"""Verify Codex CLI skill expansion through a local, inert Responses fixture."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import re
from pathlib import Path
import subprocess
import tempfile
import threading

class Probe(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.server.inputs.append(json.dumps(request['input']))
        pending = list(request.get('tools', []))
        while pending:
            tool = pending.pop()
            pending.extend(tool.get('tools', []))
            if tool.get('name') == 'spawn_agent':
                print('spawn_agent fields', sorted(tool['parameters']['properties']))
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.end_headers()
        message = dict(type='message', role='assistant', id='msg_1',
                       content=[dict(type='output_text', text='mock')])
        for event in [dict(type='response.created', response=dict(id='resp_1')),
                      dict(type='response.output_item.done', item=message),
                      dict(type='response.completed', response=dict(id='resp_1', status='completed', output=[]))]:
            self.wfile.write(('event: ' + event['type'] + '\ndata: ' + json.dumps(event) + '\n\n').encode())

def check_expansion(env):
    with HTTPServer(('127.0.0.1', 0), Probe) as server, tempfile.TemporaryDirectory() as tmp:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        args = ['codex', 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only',
                '-m', 'gpt-5.4', '-c', 'model_provider="fixture"',
                '-c', 'model_providers.fixture.name="Fixture"',
                '-c', f'model_providers.fixture.base_url="http://127.0.0.1:{server.server_port}/v1"',
                '-c', 'model_providers.fixture.wire_api="responses"',
                '-c', 'model_providers.fixture.request_max_retries=0',
                '-c', 'model_providers.fixture.stream_max_retries=0']
        try:
            for skill in ['poteto-mode', 'swarm', 'interrogate', 'arena', 'architect']:
                server.inputs = []
                prompt = '$pstack:' + skill + ' Review a list deduplication fixture. No actions.'
                result = subprocess.run([*args, prompt], cwd=tmp, env=env, capture_output=True,
                                        text=True, timeout=30, check=True)
                source = Path('harness/pstack/codex/skills') / skill / 'SKILL.md'
                body = source.read_text().split('---', 2)[2].strip()
                if result.stdout.strip() != 'mock':
                    raise RuntimeError('unexpected provider response')
                messages = [item.get('text', '') for payload in server.inputs for x in json.loads(payload)
                            for item in x.get('content', []) if isinstance(item, dict)]
                loaded = next(m for m in messages if f'<name>pstack:{skill}</name>' in m)
                installed = Path(re.search(r'<path>(.*?)</path>', loaded)[1])
                if not installed.resolve().is_relative_to(Path(env['HOME']).resolve()) or installed.read_bytes() != source.read_bytes():
                    raise RuntimeError(f'Wrong installed source for {skill}')
                status = 'full body'
                if body not in loaded:
                    if 'Codex can truncate this prompt.' not in loaded or body[:1000] not in loaded:
                        raise RuntimeError(f'Unprotected partial prompt for {skill}')
                    status = 'partial body with full-file instruction and verified path'
                print('Verified CLI prompt expansion for', skill, status)

            profile = installed.parents[2] / 'docs/harness/codex/profile.mjs'
            instructions = Path(env['CODEX_HOME']) / 'AGENTS.md'
            instructions.write_text('Keep the fixture rule.\n')
            for action in ['enable', 'disable']:
                subprocess.run(['node', str(profile), action], cwd=tmp, env=env, check=True, timeout=30)
                server.inputs = []
                subprocess.run([*args, 'Review a list deduplication fixture. No actions.'],
                               cwd=tmp, env=env, capture_output=True, timeout=30, check=True)
                payload = ''.join(server.inputs)
                routed = 'rock2126-pstack begin' in payload and 'every top-level task' in payload
                if 'Keep the fixture rule.' not in payload or routed != (action == 'enable'):
                    raise RuntimeError(f'Wrong default routing after {action}')
            print('Verified default routing instructions in plain Codex requests and removal')
        finally:
            server.shutdown()
