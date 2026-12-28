#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const usage = `node tools.mjs worktree [commit]
node tools.mjs watch <attempts> <interval-seconds> -- <check> [args...]
Only poll an authorized read-only check. Exit 0 = ready, 1 = pending, other = stop.
The check runs in the foreground with a 60-second timeout per attempt.`;

function worktree(ref = "HEAD") {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  const commit = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}");
  if (git("status", "--porcelain")) throw Error("Dirty checkout. Serialize writes or use a clean base.");
  const path = realpathSync(mkdtempSync(join(tmpdir(), "pstack-writer-")));
  try {
    git("worktree", "add", "--quiet", "--detach", path, commit);
  } catch (error) {
    try { rmdirSync(path); } catch { console.error("Inspect incomplete worktree: " + path); }
    throw error;
  }
  console.log(JSON.stringify({ path, commit }));
}

async function watch([count, interval, separator, executable, ...args]) {
  const valid = (value, max) => /^[1-9]\d*$/.test(value) && Number(value) <= max;
  if (separator !== "--" || !executable || !valid(count, 120) || !valid(interval, 3600)) throw Error(usage);
  for (let i = 1; i <= Number(count); i++) {
    const result = spawnSync(executable, args, {
      stdio: ["ignore", "inherit", "inherit"], timeout: 60000, killSignal: "SIGKILL",
    });
    if (result.error) throw result.error;
    if (result.signal) throw Error("Check stopped by " + result.signal);
    if (result.status !== 1) {
      process.exitCode = result.status;
      return;
    }
    if (i < Number(count)) await sleep(Number(interval) * 1000);
  }
  console.error("Still pending after " + count + " checks.");
  process.exitCode = 1;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "worktree" && args.length <= 1) worktree(...args);
  else if (command === "watch") await watch(args);
  else if (command === "--help" || !command) console.log(usage);
  else throw Error(usage);
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
