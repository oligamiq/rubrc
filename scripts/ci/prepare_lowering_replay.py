"""Recover exact pre-merge function counts from verified optimizer cache outputs."""
import hashlib
import json
import sys
from pathlib import Path
from extract_wasm_functions import read_uleb
cache, logs, output = map(Path, sys.argv[1:])
calls = [json.loads(line) for line in (logs / 'optimization-invocations.jsonl').read_text().splitlines()]
modules = []
merged = None
for row in calls:
    if row['tool'] != 'wasm-opt' or 'cacheProof' not in row:
        continue
    target = row['args'][-1]
    if not (target.endswith('.adjusted.opt.wasm') or target.endswith('/merged.opt.wasm')):
        continue
    proof = row['cacheProof']
    path = (cache / proof['key'] / 'output.wasm').resolve()
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == proof['outputSha256']
    assert data[:8] == b'\0asm\1\0\0\0'
    pos, count = 8, None
    while pos < len(data):
        section = data[pos]
        length, start = read_uleb(data, pos + 1)
        pos = start + length
        assert pos <= len(data)
        if section == 3:
            count, _ = read_uleb(data, start)
    assert count is not None
    entry = {'output': target, 'path': str(path), 'definedFunctions': count, 'sha256': proof['outputSha256']}
    if target.endswith('/merged.opt.wasm'):
        merged = entry
    else:
        modules.append(entry)
assert len(modules) == 6 and merged
assert ['llvm_opt', 'rustc_opt', 'lsp_opt', 'cargo_opt', 'vfs-shell'] == [Path(m['output']).name.removesuffix('.adjusted.opt.wasm') for m in modules[1:]]
identities = {r['cacheProof']['identity']['sourceSha'] for r in calls if 'cacheProof' in r}
assert len(identities) == 1
report = {'sourceSha': identities.pop(), 'modules': modules, 'merged': merged, 'counts': [m['definedFunctions'] for m in modules], 'targetNames': ['llvm_opt', 'rustc_opt', 'lsp_opt', 'cargo_opt', 'vfs_shell'], 'threads': True, 'ownMemory': True, 'batching': True, 'scope': 'recovered pre-merge counts; no optimizer rerun or new acceptance'}
output.write_text(json.dumps(report, indent=2) + '\n')
print(report['counts'])
