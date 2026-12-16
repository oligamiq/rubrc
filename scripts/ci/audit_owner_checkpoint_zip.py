"""Reconcile original optimizer ZIP, invocation witnesses and shipped core without extracting to disk."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile


def require(match, message):
    if not match:
        raise ValueError(message)


def digest(stream):
    return hashlib.file_digest(stream, 'sha256').hexdigest()


def verify(build, archive):
    def load(name):
        return json.loads((build / name).read_text())

    artifacts = [r for r in load('artifacts-final.json') if r['id'] == 16633529531]
    require(len(artifacts) == 1, 'expected one finish checkpoint ZIP')
    artifact = artifacts[0]
    require(artifact['workflow_run']['id'] == 48978968051 and
            artifact['workflow_run']['head_sha'] == '789bbe6de5f0535e75837e6caba468c051d3e324' and
            artifact['name'] == 'checkpoint-batching-on-finish', 'unexpected producer')
    require(archive.stat().st_size == artifact['size_in_bytes'], 'wrong ZIP length')
    with archive.open('rb') as stream:
        actual = 'sha256:' + digest(stream)
    require(actual == artifact['digest'], f'whole artifact SHA mismatch: {actual}')
    invocations = [json.loads(line) for line in (build / 'finish/optimization-invocations.jsonl').read_text().splitlines()]
    proofs = [r['cacheProof'] for r in invocations if r['tool'] == 'wasm-opt']
    ordered = load('ordered-outputs.json')
    require(len(proofs) == len(ordered) == 12, 'unexpected output count')
    require(len({p['key'] for p in proofs}) == 12, 'duplicate optimizer output')
    results = []
    with zipfile.ZipFile(archive) as z:
        names = [i.filename for i in z.infolist() if not i.is_dir()]
        expected = [p['key'] + '/' + suffix for p in proofs for suffix in ('manifest.json', 'output.wasm')]
        require(sorted(names) == sorted(expected), 'missing, duplicate or unexpected entries')
        for row, proof in zip(ordered, proofs, strict=True):
            key = row['key']
            require(key == proof['key'], 'output key order mismatch')
            manifest = json.loads(z.read(key + '/manifest.json'))
            require(manifest == {'schemaVersion': 1, **{k: v for k, v in proof.items() if k != 'hit'}}, 'manifest mismatch: ' + key)
            info = z.getinfo(key + '/output.wasm')
            with z.open(info) as stream:
                sha = digest(stream)
            require(sha == proof['outputSha256'] == row['outputSha256'], 'wrong output bytes: ' + key)
            results.append({'key': key, 'bytes': info.file_size, 'sha256': sha, 'crc32': info.CRC})
    core = load('local-transport.json')
    require(ordered[-1]['stage'] == 'final-core' and results[-1]['sha256'] == core['decodedSha256'] and
            results[-1]['bytes'] == core['decodedSize'], 'packaged core differs from raw optimizer output')
    return {'status': 'verified-original-checkpoint-zip', 'digest': actual, 'artifactId': artifact['id'],
            'outputs': results, 'packagedCoreMatches': True,
            'scope': 'Original ZIP read directly; does not certify the first local extraction.'}


if __name__ == '__main__':
    build, archive, output = map(Path, sys.argv[1:])
    result = verify(build, archive)
    with output.open('x') as f:
        json.dump(result, f, indent=2)
        f.write('\n')
    print(result['status'], result['digest'], len(result['outputs']))
