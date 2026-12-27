"""Synthetic worker contract checks only. No model, hooks, network or publishing."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
import tempfile

if sys.flags.optimize:
    sys.exit("Run without -O")
worker = """
import os, time
from pathlib import Path
start = time.monotonic_ns()
from feature import unique
time.sleep(.15)
observed = unique([2, 1, 2])
Path('result').write_text(str(observed))
print(os.getpid(), start, time.monotonic_ns())
"""
broken = 'def unique(xs): return sorted(set(xs))'
fixed = 'def unique(xs): return list(dict.fromkeys(xs))'

def probe(folder, code):
    folder.mkdir()
    (folder / 'feature.py').write_text(code)
    result = subprocess.check_output([sys.executable, '-B', '-c', worker],
                                     cwd=folder, env={}, text=True, timeout=5)
    return (*map(int, result.split()), (folder / 'result').read_text())

for host in ['claude-code', 'codex', 'antigravity']:
    root = Path('harness/pstack') / host / 'skills'
    for skill in ['poteto-mode', 'swarm', 'interrogate', 'arena', 'architect', 'create-verification-skill']:
        assert (root / skill / 'SKILL.md').read_text().startswith('---')
    for book in ['feature', 'bug-fix', 'perf-issue', 'refactoring', 'investigation']:
        assert '### ' + book.replace('-', ' ') in (root / 'poteto-mode/playbooks' / (book + '.md')).read_text().lower()
    with tempfile.TemporaryDirectory() as folder:
        d = Path(folder)
        with ThreadPoolExecutor(2) as pool:
            a, b = pool.map(lambda name: probe(d / name, broken), ['left', 'right'])
        assert a[0] != b[0] and max(a[1], b[1]) < min(a[2], b[2])
        assert a[3] == b[3] == probe(d / 'reproduce', broken)[3] == '[1, 2]'
        assert probe(d / 'verify', fixed)[3] == '[2, 1]'
        print(host, 'overlapping child processes, reproduced order bug, verified fix', a, b)
# Compare a refactor against the original and measure equality calls, not elapsed time.
class Item(int):
    calls = 0
    __hash__ = int.__hash__
    def __eq__(self, other):
        Item.calls += 1
        return super().__eq__(other)

values = list(map(Item, list(range(128)) * 2))
reference = []
for value in values:
    if value not in reference:
        reference.append(value)
before = Item.calls
Item.calls = 0
assert list(dict.fromkeys(values)) == reference
assert Item.calls < before
print('equal output, equality calls', before, 'to', Item.calls)
