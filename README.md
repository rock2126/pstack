# pstack

This independent distribution of [Lauren Tan’s pstack](https://github.com/cursor/plugins/tree/main/pstack) contains only pstack. It supports Cursor and includes generated packages for Claude Code, Codex and Google Antigravity. [MIT license](pstack/LICENSE) · [User guide](pstack/docs/guide/README.md) · [Compatibility inventory](fork/MATRIX.md)

## Install

### Codex

```sh
codex plugin marketplace add rock2126/pstack --ref main
codex plugin add pstack@rock2126-pstack
```

Start a new session and select `$pstack:setup-pstack` or `$pstack:poteto-mode`. The [Codex adapter](pstack/docs/harness/codex.md) covers custom agent TOML files and the fallback when the client cannot select an agent by name.

### Claude Code

```sh
claude plugin marketplace add https://github.com/rock2126/pstack.git
claude plugin install pstack@rock2126-pstack
```

Start a new session and invoke `/pstack:poteto-mode`. See the [Claude Code adapter](pstack/docs/harness/claude-code.md).

### Antigravity and Cursor CLI

Clone this repository once and use the command for your client.

```sh
git clone https://github.com/rock2126/pstack.git
cd pstack
```

For Antigravity, validate and install the generated directory.

```sh
agy plugin validate --strict ./harness/pstack/antigravity
agy plugin install ./harness/pstack/antigravity
agy plugin list --json
```

Use `/pstack:swarm` and check which skill loaded. Antigravity also has a built-in swarm command. See the [Antigravity adapter](pstack/docs/harness/antigravity.md).

For Cursor CLI, launch a session from your project with the absolute path to the source plugin.

```sh
agent --plugin-dir /absolute/path/to/pstack/pstack
```

Some playbooks refer to external tools such as Cursor Team Kit’s deslop. These tools are optional external dependencies. Use the host adapter’s fallback or report any unavailable check. Review permissions before using publishing or automation playbooks.

## Development

Edit [pstack/](pstack/) and regenerate the packages with `node scripts/generate-pstack-harness-trees.mjs`. See [checks and provenance](fork/README.md). This repository has no automated upstream synchronization.
