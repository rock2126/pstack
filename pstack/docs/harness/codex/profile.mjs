#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { supportsCompressedHistory } from "./sessions.mjs";

const home = resolve(process.env.CODEX_HOME || join(homedir(), ".codex"));
const target = join(home, "AGENTS.md");
const override = join(home, "AGENTS.override.md");
const sheet = join(home, "pstack-models.md");
const tools = fileURLToPath(new URL("./tools.mjs", import.meta.url));
const start = "<!-- rock2126-pstack begin -->";
const end = "<!-- rock2126-pstack end -->";
const read = path => existsSync(path) ? readFileSync(path, "utf8") : "";

function codex(...args) {
  return JSON.parse(execFileSync("codex", args, { encoding: "utf8", timeout: 15000, maxBuffer: 8 << 20 }));
}

function pluginRoot() {
  const listing = codex("plugin", "list", "-m", "rock2126-pstack", "--json");
  const plugin = listing.installed.find(p => p.pluginId === "pstack@rock2126-pstack" && p.enabled);
  if (!plugin || !/^[0-9][a-zA-Z0-9.-]*$/.test(plugin.version)) throw Error("Install and enable pstack@rock2126-pstack first");
  const root = join(home, "plugins/cache/rock2126-pstack/pstack", plugin.version);
  for (const path of ["skills/poteto-mode/SKILL.md", "docs/harness/codex.md"]) {
    if (!existsSync(join(root, path))) throw Error("Missing installed file: " + join(root, path));
  }
  return root;
}

function instructions(root) {
  if (/[\r\n]/.test(root + tools)) throw Error("Unexpected newline in profile path");
  return [
    start,
    "## pstack for Codex",
    "Use pstack for every top-level task across all projects unless the user explicitly opts out. No skill mention is needed. This includes questions, investigations, one-file edits, tests, documentation, reviews, routine commands and Git delivery.",
    "Before acting, load the full " + root + "/skills/poteto-mode/SKILL.md and " + root + "/docs/harness/codex.md once per session. Reuse them on follow-ups. If the path is stale, locate the enabled pstack@rock2126-pstack version via codex plugin list, then read its installed files. Disclose missing capabilities.",
    "Match each new goal to its pstack playbook or the explicitly requested skill. Follow the current playbook on continuation. Keep questions and investigations read-only. For simple work use a lightweight pstack pass with one agent: confirm scope, do the minimum, verify the result. Delegates follow their assigned scope without restarting routing.",
    "Reproduce bugs before fixing and rerun the same check afterward. For features and refactors establish the contract and check affected callers. Verify UI changes in the app when possible. For Git delivery inspect the scoped diff, preserve unrelated edits and check the resulting branch or remote commit. Report evidence and unverified steps.",
    "Scale up only for independent work or review. Use swarm for separate slices, arena for competing solutions and interrogate for adversarial review. Default to at most two concurrent delegates when permitted. Before delegation read " + sheet + " if present, use only supported models and efforts, disclose fallbacks and skip same-family cross-judging.",
    "Give parallel writers separate Git worktrees at the same approved commit. Use separate build outputs and ports. If isolation fails, serialize. For local worktrees and explicitly requested bounded status checks use node " + JSON.stringify(tools) + " --help. Never imply background monitoring.",
    "Stay within the user request and host permissions. A playbook alone grants no permission to publish, push, merge, deploy, contact others, change credentials or schedule work. Keep read-only tasks read-only.",
    end,
  ].join("\n");
}

function splitProfile(text) {
  const i = text.indexOf(start), j = text.indexOf(end);
  if (i === -1 && j === -1) return { before: text, after: "", current: "" };
  if (i < 0 || j < i || text.lastIndexOf(start) !== i || text.lastIndexOf(end) !== j) {
    throw Error("Ambiguous pstack markers in " + target);
  }
  return { before: text.slice(0, i), current: text.slice(i, j + end.length), after: text.slice(j + end.length) };
}

function update(text, next) {
  if (text === next) return;
  const mode = existsSync(target) ? lstatSync(target).mode & 0o777 : 0o600;
  const tmp = target + ".pstack-" + process.pid;
  writeFileSync(tmp, next, { flag: "wx", mode });
  try {
    if (read(target) !== text) throw Error("AGENTS.md changed during update. Retry.");
    renameSync(tmp, target);
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}

function checkModels() {
  const config = read(sheet).trim();
  if (!config) return { mode: "inherit-parent" };
  const models = codex("debug", "models").models.filter(m => m.visibility === "list");
  const unsupported = [];
  const roles = {};
  for (const line of config.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon < 1) throw Error("Invalid role in " + sheet);
    const role = line.slice(0, colon).trim();
    if (role === "default effort") continue;
    roles[role] = line.slice(colon + 1).split(",").map(s => s.trim());
    for (const value of roles[role]) {
      if (["auto", "inherit-parent"].includes(value)) continue;
      const [slug, effort] = value.split("@");
      if (!models.some(m => m.slug === slug && (!effort || m.supported_reasoning_levels.some(r => r.effort === effort)))) {
        unsupported.push({ role, value });
      }
    }
  }
  return { roles, unsupported };
}

function main(command) {
  if (!["enable", "disable", "status", "doctor"].includes(command)) {
    console.log("node profile.mjs enable | disable | status | doctor");
    if (command && command !== "--help") process.exitCode = 2;
    return;
  }
  if (lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error("Refusing symlink: " + target);
  const text = read(target);
  const { before, current, after } = splitProfile(text);
  if (command === "disable") {
    if (current) update(text, before.replace(/\n\n$/, "") + after.replace(/^\n/, ""));
    console.log("pstack default routing disabled");
    return;
  }
  const root = pluginRoot();
  const block = instructions(root);
  const overridden = Boolean(read(override).trim());
  if (command === "enable") {
    if (overridden) throw Error("Active override shadows AGENTS.md: " + override);
    const next = current ? before + block + after : text + (text ? "\n\n" : "") + block + "\n";
    update(text, next);
    console.log("pstack default routing enabled in " + target);
    return;
  }
  const routing = overridden ? "shadowed" : !current ? "off" : current === block ? "on" : "refresh";
  const result = { root, routing, target, tools, node: process.version, compressedHistory: supportsCompressedHistory() };
  if (command === "doctor") {
    result.models = checkModels();
    if (!result.compressedHistory || result.models.unsupported?.length || routing !== "on" || !existsSync(tools)) process.exitCode = 1;
  }
  console.log(JSON.stringify(result, null, 2));
}

try { main(process.argv[2]); }
catch (error) { console.error(error.message); process.exitCode = 1; }
