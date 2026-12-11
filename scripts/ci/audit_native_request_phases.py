"""Reject ambiguous audit windows in a native restored-request transcript."""
import argparse
import json
from pathlib import Path


def audit(rows):
    def positions(direction, method):
        return [i for i, row in enumerate(rows) if row['direction'] == direction and row['message'].get('method') == method]
    statuses = [(i, rows[i]['message']['params']['message']) for i in positions('receive', 'rust-analyzer/stdlibCacheStatus')]
    boundaries = [i for i, text in statuses if '[stdlib-cache] audit:' in text]
    opens = positions('send', 'textDocument/didOpen')
    shutdowns = positions('send', 'shutdown')
    if len(boundaries) != 1 or len(opens) != 1 or len(shutdowns) != 1:
        raise ValueError('require one graph audit, one open, one shutdown; repeated audits can clear counts')
    if not boundaries[0] < opens[0] < shutdowns[0]:
        raise ValueError('invalid post-graph request audit order')
    if not any('[stdlib-cache] loaded:' in text and i < boundaries[0] for i, text in statuses):
        raise ValueError('missing earlier cache load')
    if not any('[stdlib-cache] merged:' in text and i < boundaries[0] for i, text in statuses):
        raise ValueError('missing earlier cache merge')
    return {'passed': True, 'graphAuditLine': boundaries[0] + 1, 'openLine': opens[0] + 1,
            'shutdownLine': shutdowns[0] + 1, 'releaseAcceptance': False,
            'scope': 'transcript phase order only; not shutdown worker quiescence or CPU attribution'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('transcript', type=Path)
    args = parser.parse_args()
    print(json.dumps(audit([json.loads(line) for line in args.transcript.read_text().splitlines()]), indent=2))
