import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const repository = fileURLToPath(new URL("../../", import.meta.url));

const body = '# Worker\nUse "quotes", \\\\ and """ here.\n';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "pstack-harness-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const skill = (name, explicit) => write(`pstack/skills/${name}/SKILL.md`,
    `---\nname: ${name}\ndescription: A fixture skill\ndisable-model-invocation: ${explicit}\n---\n\n# ${name}\n\nUse the Task tool.\n`);
  cpSync(join(repository, "scripts/generate-pstack-harness-trees.mjs"), join(root, "scripts/generate-pstack-harness-trees.mjs"), { recursive: true });
  cpSync(join(repository, "pstack/docs/harness"), join(root, "pstack/docs/harness"), { recursive: true });
  write("pstack/metadata.json", JSON.stringify({ name: "pstack", version: "1.0.0" }));
  write("pstack/README.md", "# pstack\n\n[asset](./assets/banner.txt)\n");
  write("pstack/LICENSE", "fixture license\n");
  write("pstack/assets/logo.png", "fixture");
  write("pstack/assets/banner.txt", "not installed\n");
  write("pstack/agents/comment-sicko.md", `---\nname: comment-sicko\ndescription: "A fixture agent"\nmodel: claude-opus-5-5-xhigh-fast\nis_background: true\n---\n${body}`);
  write("pstack/docs/guide/README.md", "# Guide\n");
  skill("manual", true);
  skill("automatic", false);
  const run = (...args) => spawnSync(process.execPath, [join(root, "scripts/generate-pstack-harness-trees.mjs"), ...args], { encoding: "utf8" });
  const read = (path) => readFileSync(join(root, path), "utf8");
  return { root, write, read, run, skill };
}

function succeeds(result) {
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

test("generates both installable trees without changing source skills", (t) => {
  const f = fixture(t);
  const before = f.read("pstack/skills/manual/SKILL.md");
  succeeds(f.run());
  succeeds(f.run("--check"));
  assert.equal(f.read("pstack/skills/manual/SKILL.md"), before);
  for (const host of ["antigravity", "codex"]) {
    const prefix = `harness/pstack/${host}`;
    assert.equal(JSON.parse(f.read(`${prefix}/plugin.json`)).version, "1.0.0");
    assert.match(f.read(`${prefix}/skills/manual/SKILL.md`), new RegExp(`docs/harness/${host}\\.md`));
    if (host === "codex") assert.equal(f.read(`${prefix}/agents/comment-sicko.md`), f.read("pstack/agents/comment-sicko.md"));
    assert.match(f.read(`${prefix}/README.md`), /https:\/\/github\.com\/rock2126\/pstack\/blob\/main\/pstack\/assets\/banner.txt/);
  }
  const manifest = JSON.parse(f.read("harness/pstack/codex/.codex-plugin/plugin.json"));
  assert.equal(manifest.name, "pstack");
  assert.equal(manifest.skills, "./skills/");
  assert.equal(manifest.version, "1.0.0");
  assert.equal(f.read("harness/pstack/codex/skills/manual/agents/openai.yaml"), "policy:\n  allow_implicit_invocation: false\n");
  assert.equal(f.read("harness/pstack/codex/skills/automatic/agents/openai.yaml"), "policy:\n  allow_implicit_invocation: true\n");
  assert.equal(f.read("harness/pstack/codex/docs/harness/codex/sessions.mjs"), f.read("pstack/docs/harness/codex/sessions.mjs"));
});

test("the Codex compatibility manifest drops $schema while the portable copy keeps it", (t) => {
  const f = fixture(t);
  const $schema = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
  f.write("pstack/metadata.json", JSON.stringify({ $schema, name: "pstack", version: "1.0.0" }));
  succeeds(f.run());
  assert.deepEqual(JSON.parse(f.read("harness/pstack/codex/.codex-plugin/plugin.json")),
    { name: "pstack", version: "1.0.0", skills: "./skills/" });
  assert.equal(JSON.parse(f.read("harness/pstack/codex/plugin.json")).$schema, $schema);
  assert.equal(JSON.parse(f.read("harness/pstack/antigravity/plugin.json")).$schema, undefined);
});

test("regeneration carries new skills, invocation changes and versions to both hosts", (t) => {
  const f = fixture(t);
  succeeds(f.run());
  f.skill("new-skill", true);
  f.skill("manual", false);
  f.write("pstack/metadata.json", JSON.stringify({ name: "pstack", version: "2.0.0" }));
  assert.equal(f.run("--check").status, 1);
  succeeds(f.run());
  succeeds(f.run("--check"));
  for (const host of ["antigravity", "codex"]) {
    assert.equal(JSON.parse(f.read(`harness/pstack/${host}/plugin.json`)).version, "2.0.0");
    assert.match(f.read(`harness/pstack/${host}/skills/new-skill/SKILL.md`), /# new-skill/);
  }
  assert.equal(f.read("harness/pstack/codex/skills/manual/agents/openai.yaml"), "policy:\n  allow_implicit_invocation: true\n");
  assert.equal(f.read("harness/pstack/codex/skills/new-skill/agents/openai.yaml"), "policy:\n  allow_implicit_invocation: false\n");
});

test("check rejects drift in either generated tree", (t) => {
  const f = fixture(t);
  for (const host of ["antigravity", "codex"]) {
    succeeds(f.run());
    f.write(`harness/pstack/${host}/skills/manual/SKILL.md`, "stale\n");
    const result = f.run("--check");
    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes(`harness/pstack/${host}/skills/manual/SKILL.md`));
  }
});

test("generation rejects a missing Codex tool mapping", (t) => {
  const f = fixture(t);
  f.write("pstack/docs/harness/codex.md", f.read("pstack/docs/harness/codex.md").replaceAll("`Task`", "Task"));
  const result = f.run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Codex adapter has no row for `Task`/);
});

test("generation refuses to overwrite authored invocation metadata", (t) => {
  const f = fixture(t);
  f.write("pstack/skills/manual/agents/openai.yaml", "interface:\n  display_name: Manual\n");
  const result = f.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /agents\/openai.yaml is generated/);
});

test("only Codex gets custom agents and check detects stale definitions", (t) => {
  const f = fixture(t);
  succeeds(f.run());
  assert.deepEqual(readdirSync(join(f.root, "harness/pstack/antigravity/agents")), ["comment-sicko.md"]);
  const path = "harness/pstack/codex/agents/comment-sicko.toml";
  const lines = f.read(path).trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'name = "comment-sicko"');
  assert.equal(lines[1], 'description = "A fixture agent"');
  assert.match(lines[2], /^developer_instructions = /);
  const instructions = JSON.parse(lines[2].slice("developer_instructions = ".length));
  assert.match(instructions, /docs\/harness\/codex\.md/);
  assert.ok(instructions.endsWith(body));
  assert.doesNotMatch(instructions, /is_background|claude-opus/);

  f.write(path, "stale\n");
  const result = f.run("--check");
  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes(path));
});

test("agents require a name and description in frontmatter", (t) => {
  const f = fixture(t);
  for (const header of ["", "name: comment-sicko", "description: A comment-sicko", 'name: comment-sicko\ndescription: "unfinished']) {
    f.write("pstack/agents/comment-sicko.md", `---\n${header}\n---\n${body}`);
    const result = f.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /agents\/comment-sicko.md requires parsable name and description/);
  }
});

test("long Codex entries request the complete installed file before CLI truncation", (t) => {
  const f = fixture(t);
  const path = "skills/manual/SKILL.md";
  const content = f.read("pstack/" + path) + "long prompt\n".repeat(900) + "Final routing rule\n";
  f.write("pstack/" + path, content);
  succeeds(f.run());
  const installed = f.read("harness/pstack/codex/" + path);
  assert.match(installed.slice(0, 500), /read the full installed SKILL.md/);
  assert.ok(installed.endsWith("Final routing rule\n"));
  assert.doesNotMatch(f.read("harness/pstack/antigravity/" + path), /Codex can truncate/);
});
