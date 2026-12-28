"""Probe a disposable Codex home, using a local marketplace and no model calls."""
import json
import os
from pathlib import Path
import signal
import subprocess
import tempfile

signal.alarm(60)
expected = {'pstack:' + p.parent.name for p in Path('pstack/skills').glob('*/SKILL.md')}
with tempfile.TemporaryDirectory() as home:
    (Path(home) / ".codex").mkdir()
    env = dict(HOME=home, CODEX_HOME=home + '/.codex', PATH=os.environ['PATH'])
    for args in [['marketplace', 'add', str(Path.cwd())], ['add', 'pstack@rock2126-pstack'], ['list']]:
        subprocess.run(['codex', 'plugin', *args], env=env, cwd=home, check=True)
    p = subprocess.Popen(['codex', 'app-server'], env=env, cwd=home,
                         stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def rpc(i, method, params):
        print(json.dumps(dict(id=i, method=method, params=params)), file=p.stdin, flush=True)
        for line in p.stdout:
            message = json.loads(line)
            if message.get('id') == i:
                return message['result']
        raise RuntimeError('app-server exited')

    try:
        print(rpc(1, 'initialize', {'clientInfo': {'name': 'probe', 'version': '1'}}))
        data = rpc(2, 'skills/list', {'cwds': [home], 'forceReload': True})['data'][0]
        found = {x['name'] for x in data['skills'] if x['enabled'] and '/pstack/' in x['path']
                 and Path(x['path']).resolve().is_relative_to(Path(home).resolve())}
        if data['errors'] or found != expected:
            raise RuntimeError((data['errors'], expected ^ found))
        print(len(found), 'enabled pstack skills discovered')
    finally:
        p.terminate()
        p.wait(timeout=5)
    signal.alarm(180)
    from entrypoints import check_expansion
    check_expansion(env)
