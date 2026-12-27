# Maintaining the pstack integration

This integration retains the full cursor/plugins repository for a GitHub fork. Only pstack is integrated here. The original MIT license and attribution are in [pstack/LICENSE](../pstack/LICENSE). The canonical inputs live in pstack/, including the host adapters. Head commits at integration time were

- cursor/plugins main 3f7f415a493a0d5d42c8a178469f0146e8e7f6a1
- [#1517](https://github.com/cursor/plugins/pull/1517) fa0f125fed3c8a08d21dd30809172dd244e4cb10
- [#1518](https://github.com/cursor/plugins/pull/1518) fa07518a7b4d993483f2db9b040ee59b4672765f

## First checkout

For a bundle, clone the main branch and remove the local bundle remote. For a GitHub clone, keep the existing fork origin. Only register a verified fork as origin.

```sh
git clone -b main pstack.bundle pstack
cd pstack
git remote remove origin
git remote add upstream https://github.com/cursor/plugins.git
git remote set-url --push upstream DISABLED
git fetch upstream refs/heads/main:refs/remotes/upstream/main
```

## Preview, review and integrate

Use a clean disposable Linux checkout, Git 2.38+, Node 24.22.x, npm, Python 3.11+, Bun and Codex CLI with plugin support. Use an environment without credentials, private proxy URLs or global plugins. Review changed scripts and workflows before running them. Use a clean checkout for each update to avoid reusing dependencies.

```sh
fork/sync --dry-run
target=$(git rev-parse upstream/main)
git diff main..."$target"
fork/sync "$target"
```

The preview fetches only upstream main and tests the merge in memory. Conflicts give a nonzero exit. The update command rechecks the reviewed SHA, creates a sync branch, merges with ancestry, regenerates all three outputs and runs [the checks](verify). It never pushes or advances main. No change is a no-op. Compare the PR heads separately if reviewing revisions to the two proposed adapters. Never silently replace the original pins.

## Conflicts and changed rules

Keep the sync branch checked out. Use `git status`, `git diff --cc` and `git show :1:path`, `:2:path`, `:3:path` for base, fork and upstream. Reconcile canonical skills, tools, generator, manifests, tests, CI and adapter semantics individually. Preserve both host policies and update tool fallbacks for new upstream features. Review new hooks and permissions. Stage resolved sources individually. Do not choose either side of generated harness/pstack conflicts. Inspect any new upstream generated layout before regeneration.

Any canonical change intentionally trips the [matrix](MATRIX.md) review gate. After reviewing new rules and extending the assertions as needed, resume from the repository root.

```sh
target=$(git rev-parse MERGE_HEAD)
node scripts/generate-pstack-harness-trees.mjs
python3 fork/matrix.py --write
git diff -- fork/MATRIX.md
git add fork/MATRIX.md
fork/finish "$target"
```

On any error remain on the candidate, fix the cause and rerun finish. If unresolved, leave main alone and report the failing check and paths. To discard just the pending merge after saving any work, use `git merge --abort`. No reset or force push is needed.

## Publication

Inspect the candidate diff including workflow triggers. Confirm the public fork parent, owner, main history, and that origin points to it. If remote main diverged, stop and reconcile separately. Recheck whether new upstream commits arrived during review.

```sh
candidate=$(git branch --show-current)
git diff --stat main..."$candidate"
git diff main..."$candidate" -- .github/workflows
git remote -v
git fetch origin main
git merge-base --is-ancestor origin/main "$candidate" &&
  git switch main &&
  git merge --ff-only "$candidate" &&
  git push origin main:main
```

## Evidence boundaries and recurring checks

- Run `fork/verify` in a fresh credential-free environment. The generator checks known tool keys and packaged Markdown links. The inventory tracks all source changes. Check prose references, new tool names, external URLs and host semantics manually. No claim of complete native parity follows from static checks.
- `python3 fork/discover.py` adds the local Codex marketplace, installs only pstack and checks all enabled skills through app-server in a temporary home. A local inert Responses fixture also checks prompt expansion, the fallback instruction for truncated prompts and exact installed bytes for the five explicit CLI entries below and prints the exposed spawn schema. It never requests tool use or model inference. Plugin installation alone does not register custom agent definitions. Inspect the live spawn schema. With no agent selector, use the adapter's brief fallback when delegation is available. Never treat task_name as an agent type.
- `python3 fork/fixture.py` checks representative routes and runs a synthetic order-preserving deduplication exercise in parallel subprocesses. Its reproduction, verification and operation counts test the fixture only. The subprocesses do not execute skill prompts. Watch-PR unit tests use fakes. Never run autonomous shipping, cloud routines or live PR writes for verification.
- On authorized clients, repeat a fresh isolated task via `$pstack:poteto-mode`, `$pstack:swarm`, `$pstack:interrogate`, `$pstack:arena` and `$pstack:architect`. In Antigravity verify the installed path and use `/pstack:swarm` to avoid the built-in command. Run the client's strict validator when available. Require timestamped worker overlap, isolated paths, a separate blind review, replayable failure and passing fix. Record actual model IDs separately. Test feature, bug fix, perf and refactor on the same fixture. Never mark a missing capability as passed.
- The initial integration verified Codex CLI discovery. Live model workflows, named agent dispatch, independent model reviews, Claude Code, Cursor and Antigravity native execution remain unverified. Cursor-only automations are excluded. Optional live statechart checks require TLC and Lean. The Linux test wrapper reaps orphaned processes when container PID 1 does not.
