"""Verify an isolated analyzer-count experiment changed only its declared JS file."""
import hashlib
import json
from pathlib import Path
import sys


def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def verify(source, candidate):
    source, candidate = Path(source).resolve(), Path(candidate).resolve()
    metadata_name = '__analyzer_threads_diagnostic.json'
    metadata = json.loads((candidate / metadata_name).read_text())
    assert metadata['source'] == str(source)
    assert metadata['threads'] in (1, 4)
    paths = lambda root: {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    original, altered = paths(source), paths(candidate)
    assert altered == original | {metadata_name}, 'unexpected file additions or removals'
    changes = []
    for relative in sorted(original):
        a, b = source / relative, candidate / relative
        assert not a.is_symlink() and not b.is_symlink()
        before, after = sha(a), sha(b)
        if before != after:
            assert relative == metadata['file'], f'unexpected change: {relative}'
            assert before == metadata['beforeSha256'] and after == metadata['afterSha256']
            needle = 'mainLoopThreads:typeof e==`number`&&Number.isFinite(e)&&e>1?Math.min(4,Math.max(2,Math.floor(e/2))):1'
            text = a.read_text()
            assert text.count(needle) == 1
            assert text.replace(needle, f"mainLoopThreads:{metadata['threads']}") == b.read_text()
            changes.append(relative)
    assert changes == [metadata['file']], 'declared change absent'
    return {'status': 'verified-isolated-diagnostic', 'threads': metadata['threads'],
            'unchangedFiles': len(original) - 1, 'changedFiles': changes,
            'scope': 'exact frontend-only intervention, not release acceptance', 'metadata': metadata}


if __name__ == '__main__':
    result = verify(sys.argv[1], sys.argv[2])
    Path(sys.argv[3]).write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
