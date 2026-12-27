# pstack maintenance

The canonical source is in pstack/. Preserve the [MIT license and Lauren Tan’s attribution](../pstack/LICENSE). This standalone distribution was assembled from

- [cursor/plugins main](https://github.com/cursor/plugins/commit/3f7f415a493a0d5d42c8a178469f0146e8e7f6a1) at 3f7f415a493a0d5d42c8a178469f0146e8e7f6a1
- [Antigravity PR 1517](https://github.com/cursor/plugins/pull/1517) at fa0f125fed3c8a08d21dd30809172dd244e4cb10
- [Codex PR 1518](https://github.com/cursor/plugins/pull/1518) at fa07518a7b4d993483f2db9b040ee59b4672765f

History before commit 6338e3d and that commit itself contain the original marketplace. There is no upstream update job. Maintain pstack directly. Do not merge the entire marketplace back into this repository.

## Test a change

Use a clean Linux checkout and a disposable environment without credentials. Install Node 24.22.x, npm, Python 3.11+, Bun and Codex CLI. Run from the repository root.

```sh
node scripts/generate-pstack-harness-trees.mjs
node scripts/generate-pstack-harness-trees.mjs --check
python3 fork/matrix.py
fork/verify
```

The independent [matrix](MATRIX.md) checks the exact platform set, native manifests, the single Codex registration and standalone Antigravity manifest, all source skills, principle routing, playbooks and agents. A changed source digest requires review. Check the changed tool mappings and policies before running `python3 fork/matrix.py --write`, inspect the diff and rerun verification.

The Codex discovery test uses a temporary home and an inert local model endpoint. The parallel subprocess exercise in fixture.py is synthetic. Live agent behavior, model diversity, permissions and independent reviews need separate testing in an authorized client. Optional live statechart checks need TLC and Lean.
