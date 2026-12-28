import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../../pstack/docs/harness/codex/", import.meta.url));
function fixture(t) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "pstack test ")));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, "repo");
  mkdirSync(root);
  const env = { HOME: temp, CODEX_HOME: temp, TMPDIR: temp, PATH: temp + ":" + process.env.PATH };
  const run = (file, ...args) => spawnSync(process.execPath, [join(dir, file), ...args], {
    cwd: root, env, encoding: "utf8", timeout: 10000,
  });
  const profile = (...args) => run("profile.mjs", ...args);
  const tools = (...args) => run("tools.mjs", ...args);
  const plugin = join(temp, "plugins/cache/rock2126-pstack/pstack/1.2.3");
  for (const file of ["docs/harness/codex.md", "skills/poteto-mode/SKILL.md"]) {
    mkdirSync(join(plugin, file, ".."), { recursive: true });
    writeFileSync(join(plugin, file), "fixture");
  }
  writeFileSync(join(temp, "codex"), `#!/bin/sh
case "$1" in
plugin) echo '{"installed":[{"pluginId":"pstack@rock2126-pstack","version":"1.2.3","enabled":true}]}' ;;
debug) echo '{"models":[{"slug":"test","visibility":"list","supported_reasoning_levels":[{"effort":"high"}]}]}' ;;
*) exit 99 ;;
esac
`, { mode: 0o755 });
  return { temp, root, env, profile, tools, target: join(temp, "AGENTS.md") };
}

test("router is opt-in, repeatable and preserves existing and subsequently appended rules", t => {
  const { profile, target } = fixture(t);
  assert.equal(JSON.parse(profile("status").stdout).routing, "off");
  assert.equal(existsSync(target), false);
  const original = "用户规则\r\nOther rules without a final newline";
  writeFileSync(target, original);
  const enabled = profile("enable");
  assert.equal(enabled.status, 0, enabled.stderr);
  const first = readFileSync(target, "utf8");
  assert.ok(first.startsWith(original));
  assert.match(first, /1\.2\.3\/skills\/poteto-mode\/SKILL.md/);
  assert.equal(profile("enable").status, 0);
  assert.equal(readFileSync(target, "utf8"), first);
  writeFileSync(target, first + "\nNext rule\n");
  assert.equal(profile("disable").status, 0);
  assert.equal(profile("disable").status, 0);
  assert.equal(readFileSync(target, "utf8"), original + "\nNext rule\n");
});

test("refresh replaces old exceptions and routes even a one-file edit through pstack", t => {
  const { profile, target } = fixture(t);
  const prefix = "Keep user rules.\n\n";
  const suffix = "\nKeep later rules.\n";
  writeFileSync(target, prefix + "<!-- rock2126-pstack begin -->\nsmall edits on the direct path\n<!-- rock2126-pstack end -->" + suffix);
  assert.equal(JSON.parse(profile("status").stdout).routing, "refresh");
  assert.equal(profile("enable").status, 0);
  const text = readFileSync(target, "utf8");
  assert.ok(text.startsWith(prefix) && text.endsWith(suffix));
  assert.doesNotMatch(text, /direct path/);
  assert.match(text, /every top-level task/);
  assert.match(text, /one-file edits/);
  assert.match(text, /poteto-mode\/SKILL.md/);
  assert.match(text, /docs\/harness\/codex.md/);
  assert.match(text, /read-only/i);
  assert.equal(JSON.parse(profile("status").stdout).routing, "on");
});

test("ambiguous markers, active overrides and symlinks are left untouched", t => {
  const { profile, target, temp } = fixture(t);
  const broken = "Rules\n<!-- rock2126-pstack begin -->\nmore rules";
  writeFileSync(target, broken);
  assert.equal(profile("enable").status, 1);
  assert.equal(profile("disable").status, 1);
  assert.equal(readFileSync(target, "utf8"), broken);
  const override = join(temp, "AGENTS.override.md");
  writeFileSync(override, "higher priority");
  writeFileSync(target, "mine");
  assert.match(profile("enable").stderr, /override/);
  rmSync(target);
  symlinkSync(override, target);
  assert.match(profile("enable").stderr, /symlink/);
  assert.equal(readFileSync(override, "utf8"), "higher priority");
});

test("doctor reports unsupported choices without editing the model sheet", t => {
  const { profile, temp } = fixture(t);
  const path = join(temp, "pstack-models.md");
  assert.equal(profile("enable").status, 0);
  const config = "feature, refactoring: test@high\narena runners: auto, inherit-parent\n";
  writeFileSync(path, config);
  assert.equal(profile("doctor").status, 0);
  const bad = config + "swarm workers: test@low, missing";
  writeFileSync(path, bad);
  const result = profile("doctor");
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).models.unsupported.map(m => m.value), ["test@low", "missing"]);
  assert.equal(readFileSync(path, "utf8"), bad);
});

test("writers get separate detached checkouts at the requested commit, never copy dirty changes", t => {
  const { root, tools, env } = fixture(t);
  const git = (...args) => execFileSync("git", args, { cwd: root, env, encoding: "utf8" }).trim();
  git("init", "-q");
  writeFileSync(join(root, "input"), "base");
  git("add", "input");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  const a = JSON.parse(tools("worktree", base).stdout);
  const b = JSON.parse(tools("worktree").stdout);
  assert.equal(a.commit, base);
  assert.equal(b.commit, base);
  assert.notEqual(a.path, b.path);
  assert.equal(git("-C", b.path, "branch", "--show-current"), "");
  writeFileSync(join(a.path, "input"), "a");
  assert.equal(readFileSync(join(b.path, "input"), "utf8"), "base");
  assert.equal(git("status", "--porcelain"), "");
  writeFileSync(join(root, "user"), "dirty");
  assert.match(tools("worktree").stderr, /Dirty checkout/);
  assert.equal(readFileSync(join(root, "user"), "utf8"), "dirty");
});

test("foreground checks stop on success, exhaustion, bad arguments and fatal errors", t => {
  const { tools } = fixture(t);
  const poll = (n, code) => tools("watch", n, "1", "--", process.execPath, "-e", code);
  assert.equal(poll("0", "process.exit(0)").status, 2);
  assert.equal(poll("1", "process.exit(1)").status, 1);
  const fatal = poll("3", "console.log(1);process.exit(7)");
  assert.equal(fatal.status, 7);
  assert.equal(fatal.stdout, "1\n");
  const ready = poll("3", "const fs=require('node:fs'); console.log(1); if (!fs.existsSync('seen')) { fs.writeFileSync('seen','1');process.exit(1) }");
  assert.equal(ready.status, 0);
  assert.equal(ready.stdout, "1\n1\n");
});
