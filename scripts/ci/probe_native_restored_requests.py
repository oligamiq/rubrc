"""Bounded native LSP cache diagnostic; never browser timing acceptance."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import queue
import subprocess
import threading
import time


def read_frame(stream):
    length = None
    while True:
        line = stream.readline()
        if not line:
            raise EOFError('LSP transport closed')
        if line == b'\r\n':
            break
        key, value = line.decode('ascii').strip().split(':', 1)
        if key.lower() == 'content-length':
            if length is not None:
                raise ValueError('duplicate Content-Length')
            length = int(value)
    if length is None or not 0 < length <= 16 * 1024 * 1024:
        raise ValueError('invalid frame length')
    chunks = bytearray()
    while len(chunks) < length:
        data = stream.read(length - len(chunks))
        if not data:
            raise EOFError('truncated frame')
        chunks.extend(data)
    return json.loads(chunks)


def frame(message):
    data = json.dumps(message, ensure_ascii=False).encode('utf-8')
    return f'Content-Length: {len(data)}\r\n\r\n'.encode() + data


def validate_workspace_discovery(workspace):
    workspace = workspace.resolve()
    if not (workspace / 'Cargo.toml').is_file():
        raise ValueError('diagnostic workspace requires Cargo.toml')
    for directory in [workspace, *workspace.parents]:
        for name in ['rust-project.json', '.rust-project.json']:
            if (directory / name).exists():
                raise ValueError('ancestor rust-project.json would shadow diagnostic Cargo workspace')


def run(binary, cache, workspace, output):
    validate_workspace_discovery(workspace)
    output.mkdir(parents=True, exist_ok=False)
    deadline = time.monotonic() + 180
    messages = queue.Queue(maxsize=10000)
    with (output / 'server.stderr.log').open('wb') as stderr, (output / 'protocol.jsonl').open('w') as log:
        process = subprocess.Popen([str(binary.resolve())], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=stderr, cwd=workspace.resolve(),
                                   env={**os.environ, 'RA_STD_CACHE': str(cache.resolve()), 'RA_STD_CACHE_AUDIT': '1'})
        def reader():
            try:
                while True:
                    messages.put(read_frame(process.stdout), timeout=1)
            except Exception as error:
                try: messages.put(error, timeout=1)
                except queue.Full: pass
        threading.Thread(target=reader, daemon=True).start()
        def send(message):
            log.write(json.dumps({'direction': 'send', 'message': message}) + '\n'); log.flush()
            process.stdin.write(frame({'jsonrpc': '2.0', **message})); process.stdin.flush()
        def wait(predicate):
            while True:
                remaining = deadline - time.monotonic()
                if remaining <= 0: raise TimeoutError('native LSP diagnostic deadline')
                message = messages.get(timeout=remaining)
                if isinstance(message, Exception): raise message
                log.write(json.dumps({'direction': 'receive', 'message': message}) + '\n'); log.flush()
                if 'method' in message and 'id' in message:
                    method = message['method']
                    if method in ['window/workDoneProgress/create', 'client/registerCapability']:
                        send({'id': message['id'], 'result': None})
                    elif method == 'workspace/configuration':
                        send({'id': message['id'], 'result': [None] * len(message['params']['items'])})
                    else:
                        send({'id': message['id'], 'error': {'code': -32601, 'message': 'unsupported diagnostic client request'}})
                if predicate(message): return message
        sequence = 0
        def request(method, params):
            nonlocal sequence
            sequence += 1
            send({'id': sequence, 'method': method, 'params': params})
            response = wait(lambda m: m.get('id') == sequence and 'method' not in m)
            if 'error' in response: raise RuntimeError(response['error'])
            return response.get('result')
        uri = (workspace.resolve() / 'src/main.rs').as_uri()
        source = (workspace / 'src/main.rs').read_text()
        try:
            request('initialize', {'processId': os.getpid(), 'rootUri': workspace.resolve().as_uri(),
                    'capabilities': {'textDocument': {'publishDiagnostics': {'versionSupport': True}},
                                     'window': {'workDoneProgress': True}},
                    'initializationOptions': {'checkOnSave': False, 'cargo': {'buildScripts': {'enable': False}},
                                              'procMacro': {'enable': False}, 'cachePriming': {'enable': False}}})
            send({'method': 'initialized', 'params': {}})
            audit = wait(lambda m: m.get('method') == 'rust-analyzer/stdlibCacheStatus' and
                         '[stdlib-cache] audit:' in m.get('params', {}).get('message', ''))
            if 'recomputed_defmaps=0' not in audit['params']['message']:
                raise RuntimeError('restored defmap reuse not proven')
            send({'method': 'textDocument/didOpen', 'params': {'textDocument': {
                'uri': uri, 'languageId': 'rust', 'version': 1, 'text': source}}})
            hints = request('textDocument/inlayHint', {'textDocument': {'uri': uri}, 'range': {
                'start': {'line': 0, 'character': 0}, 'end': {'line': len(source.splitlines()), 'character': 0}}})
            if not isinstance(hints, list) or not hints: raise RuntimeError('missing inlay response')
            completion_source = 'fn main() { let _ = std::vec::V; }\n'
            send({'method': 'textDocument/didChange', 'params': {'textDocument': {'uri': uri, 'version': 2},
                  'contentChanges': [{'text': completion_source}]}})
            completion = request('textDocument/completion', {'textDocument': {'uri': uri},
                'position': {'line': 0, 'character': completion_source.index('V;') + 1}})
            items = completion if isinstance(completion, list) else (completion or {}).get('items', [])
            if not any(item.get('label', '').startswith('Vec') for item in items):
                raise RuntimeError('std Vec completion missing')
            send({'method': 'textDocument/didChange', 'params': {'textDocument': {'uri': uri, 'version': 3},
                  'contentChanges': [{'text': 'fn main() { let value: i32 = "wrong"; }\n'}]}})
            diagnostic = wait(lambda m: m.get('method') == 'textDocument/publishDiagnostics' and
                m.get('params', {}).get('uri') == uri and m['params'].get('version') == 3 and
                any(d.get('code') == 'E0308' and 'expected i32' in d.get('message', '') for d in m['params'].get('diagnostics', [])))
            request('shutdown', None)
            send({'method': 'exit', 'params': None})
            process.wait(timeout=max(1, deadline - time.monotonic()))
            if process.returncode != 0: raise RuntimeError(f'analyzer exit {process.returncode}')
            prefix = '[restored-request-audit] '
            server_log = (output / 'server.stderr.log').read_text()
            if 'panicked at' in server_log:
                raise RuntimeError('analyzer worker panic during restored requests')
            reports = [json.loads(line.split(prefix, 1)[1]) for line in server_log.splitlines() if prefix in line]
            if len(reports) != 1 or reports[0].get('dropped') != 0 or not reports[0].get('counts'):
                raise RuntimeError('missing, empty, or truncated restored execution audit')
            result = {'requestExecutionAudit': reports[0], 'passed': True, 'releaseAcceptance': False, 'scope': 'native restored-cache requests; not browser timing',
                      'sourceSha256': hashlib.sha256(source.encode()).hexdigest(), 'inlayCount': len(hints),
                      'completionLabels': [i.get('label') for i in items], 'freshDiagnostic': diagnostic,
                      'cacheAudit': audit}
            (output / 'result.json').write_text(json.dumps(result, indent=2) + '\n')
        finally:
            if process.poll() is None:
                process.kill(); process.wait()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ['binary', 'cache', 'workspace', 'output']: parser.add_argument(name, type=Path)
    args = parser.parse_args()
    run(args.binary, args.cache, args.workspace, args.output)
