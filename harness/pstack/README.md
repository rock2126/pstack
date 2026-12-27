# pstack harness tree

This folder is generated from `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, the adapters in `pstack/docs/harness/`, `pstack/README.md`, `pstack/LICENSE`, and `pstack/metadata.json`. Do not edit it by hand.

Google Antigravity installs `antigravity/`, and Codex installs `codex/`. A relative link to a pstack file that the tree leaves out points at that file on GitHub `main` instead.

Codex's `agents/openai.yaml` files are generated from each skill's `disable-model-invocation` flag. In `codex/agents/`, `*.md` files are prompt references and `*.toml` files are Codex custom agent definitions. Codex plugins cannot bundle agents. Copy the TOML files into `~/.codex/agents/` or `.codex/agents/`.

Antigravity also bundles `pstack/assets/logo.png`. After editing those sources, run `node scripts/generate-pstack-harness-trees.mjs` from the repository root and commit the result.
