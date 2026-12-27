#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = path => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const source = read("pstack/metadata.json");
function requireValid(ok, message) {
  if (!ok) {
    console.error("ERROR: " + message);
    process.exit(1);
  }
}

requireValid(source.name === "pstack" && /^\d+\.\d+\.\d+/.test(source.version) &&
  source.description?.trim() && source.license === "MIT" && source.author?.name, "invalid source metadata");
const catalog = read(".agents/plugins/marketplace.json");
requireValid(catalog.name === "rock2126-pstack" && catalog.plugins?.length === 1,
  "expected exactly one pstack registration");
const [entry] = catalog.plugins;
const path = entry.source?.path;
requireValid(entry.source?.source === "local" && typeof path === "string" && path.startsWith("./"),
  "Codex marketplace source must be a ./-prefixed local path");
const dir = resolve(root, path);
requireValid(dir.startsWith(root + sep), "Codex marketplace source leaves the repository");
requireValid(existsSync(resolve(dir, "plugin.json")), "missing portable plugin.json");
const portable = read(resolve(dir, "plugin.json"));
requireValid(entry.name === portable.name && entry.name === "pstack", "Codex marketplace name differs from plugin.json");
requireValid(path === "./harness/pstack/codex", "unexpected Codex source");
requireValid(entry.category?.trim() && entry.policy?.installation === "AVAILABLE" &&
  ["ON_INSTALL", "ON_USE"].includes(entry.policy?.authentication), "invalid policy or category");
const codex = read(resolve(dir, ".codex-plugin/plugin.json"));
const agy = read("harness/pstack/antigravity/plugin.json");
for (const manifest of [portable, codex, agy]) {
  requireValid(manifest.version === source.version, "manifest versions differ");
  requireValid(manifest.name === source.name && manifest.description === source.description &&
    !Object.hasOwn(manifest, "hooks"), "unexpected plugin metadata or hooks");
}
requireValid(codex.skills === "./skills/" && !Object.hasOwn(codex, "$schema"), "invalid Codex manifest");
requireValid(agy.logo === "assets/logo.png" && existsSync(resolve(root, "harness/pstack/antigravity", agy.logo)),
  "invalid Antigravity logo");
console.log("Codex and Antigravity manifests validated.");
