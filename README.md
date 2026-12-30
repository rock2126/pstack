# pstack

This independent distribution of [Lauren Tan’s pstack](https://github.com/cursor/plugins/tree/main/pstack) contains only pstack. It provides two installable packages, Codex and Google Antigravity. The pstack/ directory is shared build source only. [MIT license](pstack/LICENSE) · [User guide](pstack/docs/guide/README.md) · [Compatibility inventory](fork/MATRIX.md)

## Install

### Codex

```sh
codex plugin marketplace add rock2126/pstack --ref main
codex plugin add pstack@rock2126-pstack
```

Start a new session and select `$pstack:setup-pstack` or `$pstack:poteto-mode`. The [Codex adapter](pstack/docs/harness/codex.md) covers custom agent TOML files and the fallback when the client cannot select an agent by name.

#### Optional default routing for Codex

After installing the plugin, run these commands from a trusted checkout of this repository.

```sh
node pstack/docs/harness/codex/profile.mjs enable
node pstack/docs/harness/codex/profile.mjs doctor
```

Start a new chat. Ask for an engineering review in plain language. Every task uses pstack by default, including a one-file edit or Git check. Simple requests use the lightweight single-agent workflow. To opt out for one task, say “skip pstack”. To remove only the managed instructions, run `node pstack/docs/harness/codex/profile.mjs disable`.

The profile writes a marked section to `$CODEX_HOME/AGENTS.md` (usually `~/.codex/AGENTS.md`) for all projects. Keep the checkout available and rerun `enable` after moving it or changing plugin versions. The profile leaves model preferences, approvals and credentials alone. See [routing, worktrees and foreground checks](pstack/docs/harness/codex.md#optional-default-routing).

### Google Antigravity

Clone this repository.

```sh
git clone https://github.com/rock2126/pstack.git
cd pstack
```

For Antigravity, validate and install the generated directory.

```sh
agy plugin validate --strict ./harness/pstack/antigravity
agy plugin install ./harness/pstack/antigravity
agy plugin list --json
agy agent
```

Check that `agy agent` lists `poteto-agent` and `comment-sicko`. Start a focused session with `agy --agent poteto-agent` or `agy --agent comment-sicko`. Both agents also accept delegated tasks.

Use `/pstack:swarm` and check which skill loaded. Antigravity also has a built-in swarm command. See the [Antigravity adapter](pstack/docs/harness/antigravity.md).

Use the adapters for host-specific tools, model choices and explicit limitations. Some shared instructions retain upstream terminology. Skip unavailable cloud services and use local checks where supported.

## Development

Edit [pstack/](pstack/) and regenerate the packages with `node scripts/generate-pstack-harness-trees.mjs`. See [checks and provenance](fork/README.md). This repository has no automated upstream synchronization.
