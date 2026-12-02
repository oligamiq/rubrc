"""Read-only validation of extracted preview bytes against the producer archive.

Reject links and path traversal; verify all archive regular files, and reject extra
files in the preview so a diagnostic injection cannot inherit release identity.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import tarfile


def digest(stream):
    h = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(chunk)
    return h.hexdigest()


def verify(archive, root):
    root = Path(root).resolve()
    rows = []
    seen = set()
    with Path(archive).open('rb') as f:
        archive_sha = digest(f)
    with tarfile.open(archive, 'r:gz') as tar:
        for member in tar:
            name = PurePosixPath(member.name)
            if name.is_absolute() or '..' in name.parts:
                raise ValueError('unsafe archive path')
            if member.isdir():
                continue
            if not member.isfile():
                raise ValueError('non-regular archive member')
            relative = str(name)
            if relative in seen:
                raise ValueError('duplicate archive file')
            seen.add(relative)
            target = root / relative
            if target.is_symlink() or not target.resolve().is_relative_to(root):
                raise ValueError('symlink or escaping preview path')
            if not target.is_file() or target.stat().st_size != member.size:
                raise ValueError(f'missing or wrong-size file: {relative}')
            with tar.extractfile(member) as source, target.open('rb') as actual:
                expected_sha, actual_sha = digest(source), digest(actual)
            if actual_sha != expected_sha:
                raise ValueError(f'preview content differs: {relative}')
            rows.append({'path': relative, 'bytes': member.size, 'sha256': actual_sha})
    actual_paths = set()
    for path in root.rglob('*'):
        if path.is_symlink():
            raise ValueError('unexpected preview symlink')
        if path.is_file():
            actual_paths.add(path.relative_to(root).as_posix())
    if actual_paths != seen:
        raise ValueError(f'preview file set differs: {actual_paths ^ seen}')
    return {'status': 'verified', 'archiveSha256': archive_sha, 'root': str(root),
            'fileCount': len(rows), 'files': rows,
            'scope': 'byte identity only, not performance or functional acceptance'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('root', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    result = verify(args.archive, args.root)
    args.output.write_text(json.dumps(result, indent=2) + '\n')
    print(f"Verified {result['fileCount']} files, archive {result['archiveSha256']}")
