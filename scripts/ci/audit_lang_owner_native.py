"""Check the exact private lang-owner experiment before a new browser build."""
import hashlib
import json
from pathlib import Path
from compare_native_request_counts import validate, compare
from audit_native_request_phases import audit


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check(root):
    baseline = root / 'native-restored-audit-48769756425'
    candidate = root / 'lang-owner-probe-48977868830'
    run = json.loads((candidate / 'run.json').read_text())
    harness = 'e28d92c7b2883ad9b1e945e57d9955bb64ddf84d'
    require(run['conclusion'] == 'success' and run['headSha'] == harness and run['attempt'] == 1,
            'unsuccessful or unexpected native producer')
    require(run['url'].endswith('/oligamiq/rubrc/actions/runs/48977868830'), 'wrong run')
    env = (candidate / 'environment.txt').read_text().splitlines()
    original = (baseline / 'environment.txt').read_text().splitlines()
    require(env[0] == harness and original[0] == '443d5b3cf45343bd3542f8a64d50faf8663900f7', 'wrong checkout')
    require(env[1:10] == original[1:10] and env[1] == '07e8d30e340e504655ebace245a8df17f7f91fbf',
            'analyzer or toolchain mismatch')
    hashes = {name: digest(candidate / name) for name in ['production.patch', 'lang-item-candidate.patch', 'diagnostic.patch']}
    require(hashes == {
        'production.patch': '08d36d83a4193e73a43a1970602dbec78e1c3c2c4c8f9ae07aae835295ce067e',
        'lang-item-candidate.patch': '73db09c3d472c572667ef5c1d53f92f79be47d06249be6156b2f8b9ba9387e3e',
        'diagnostic.patch': '7868abfc99603909bcc3116cfe89033be958eefc5c3ca54a7f509a811501ad94',
    }, 'wrong production or diagnostic patch')
    require(hashes['lang-item-candidate.patch'] == digest(root / 'lang-owner-round62-reference/impl-index-candidate.patch'),
            'clean local identity mismatch')
    require(digest(baseline / 'diagnostic.patch') == 'ade12981f2943b19224f1d575464be455ca946f695db0fac0f14e65457a0beb6', 'wrong baseline audit')
    for name in ['production.patch', 'workload/src/main.rs', 'workload/Cargo.toml', 'workload-identity.json', 'cache-generator/rust-project.json']:
        require((candidate / name).read_bytes() == (baseline / name).read_bytes(), f'different {name}')
    test = (candidate / 'lang-item-cache-tests.log').read_text()
    require('5 passed; 0 failed' in test and '[lang-item-persistence]' in test and 'dependency_invalidation=true' in test, 'tests incomplete')
    require('Exit status: 0' in (candidate / 'cache-generation.log').read_text(), 'generation failed')
    ref, result = validate(baseline), validate(candidate)
    for directory, data in [(baseline, ref), (candidate, result)]:
        require('panicked at' not in (directory / 'requests/server.stderr.log').read_text(), 'native worker panic')
        require(data['sourceSha256'] == digest(directory/'workload/src/main.rs') == 'c9b1504c7d9b4fd1bf9485c2981d0f2955883d03c7495a2b16bffd0fd3979624', 'source mismatch')
        msg = data['cacheAudit']['params']['message']
        for field in ['std_crates=20,', 'recomputed_defmaps=0,', 'changed_inputs=[],', 'item_tree_cache_enabled=false']:
            require(field in msg, f'bad cache evidence: {field}')
        require(any(d.get('code') == 'E0308' and 'expected i32' in d['message'] for d in data['freshDiagnostic']['params']['diagnostics']), 'type mismatch not witnessed')
    diff = compare(ref, result)
    evidence = {row['name']: [row['before'], row['after']] for row in diff['rows']}
    for name in ['AttrFlags::query_', 'ImplItems::of_', 'TraitItems::query_with_diagnostics_']:
        left, right = evidence[name]
        require(0 < right < left, f'no measured reduction: {name}')
    return {'nativeGate': 'pass', 'releaseAcceptance': False, 'patches': hashes, 'toolchain': env[1:10],
            'phases': audit([json.loads(line) for line in (candidate / 'requests/protocol.jsonl').read_text().splitlines()]),
            'inlayCount': result['inlayCount'], 'completion': result['completionLabels'],
            'freshDiagnostic': result['freshDiagnostic'], 'cache': result['cacheAudit'], 'comparison': diff}


if __name__ == '__main__':
    print(json.dumps(check(Path('docs/results/release-gates-20261203')), indent=2))
