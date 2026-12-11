"""Compare witnessed native query execution counts; never infer time saved."""
import argparse
import json
from pathlib import Path
from audit_native_request_phases import audit


def validate(root):
    result = json.loads((root / 'requests/result.json').read_text())
    audit([json.loads(line) for line in (root / 'requests/protocol.jsonl').read_text().splitlines()])
    if result.get('passed') is not True or result.get('releaseAcceptance') is not False:
        raise ValueError('missing successful diagnostic-only result')
    query = result['requestExecutionAudit']
    if query.get('dropped') != 0 or not query.get('counts'):
        raise ValueError('missing or truncated query counts')
    for name, value in query['counts'].items():
        if not isinstance(name, str) or type(value) is not int or value < 0:
            raise ValueError('invalid query count')
    diagnostic = result['freshDiagnostic']['params']
    if diagnostic.get('version') != 3 or not any(d.get('code') == 'E0308' for d in diagnostic['diagnostics']):
        raise ValueError('fresh type error missing')
    if not any(label.startswith('Vec') for label in result['completionLabels']) or result['inlayCount'] < 1:
        raise ValueError('semantic witnesses missing')
    return result


def compare(before, after):
    if before['sourceSha256'] != after['sourceSha256']:
        raise ValueError('workload source mismatch')
    left = before['requestExecutionAudit']['counts']
    right = after['requestExecutionAudit']['counts']
    rows = [{'name': name, 'before': left.get(name, 0), 'after': right.get(name, 0),
             'delta': right.get(name, 0) - left.get(name, 0)} for name in sorted(left.keys() | right.keys())]
    return {'scope': 'observed post-graph query execution counts; absent recorded names treated as zero within the observed window; not CPU/time savings or per-crate attribution',
            'releaseAcceptance': False, 'sourceSha256': before['sourceSha256'], 'rows': rows,
            'limitations': ['background work and shutdown cutoff may vary', 'source/toolchain/patch identities require independent audit', 'browser startup and Cargo gates still required']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    args = parser.parse_args()
    print(json.dumps(compare(validate(args.before), validate(args.after)), indent=2))
