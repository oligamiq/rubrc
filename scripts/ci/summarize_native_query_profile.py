"""Parse pinned RA_PROFILE text as overlapping elapsed spans, not CPU time."""
import argparse
import json
import re
from pathlib import Path


def summarize(text):
    rows = []
    pattern = re.compile(r'^( +)(\d+)ms ([^\s]+)(.*)$')
    for line_number, line in enumerate(text.splitlines(), 1):
        match = pattern.fullmatch(line)
        if not match:
            continue
        leading, digits, name, suffix = match.groups()
        # Pinned hprof.rs: 2*level spaces + 3 spaces + minimum-width-5 ms.
        indent = len(leading) - 3 - max(0, 5 - len(digits))
        if indent < 0 or indent % 2:
            raise ValueError(f'invalid pinned span indentation at line {line_number}')
        calls = re.search(r' \((\d+) calls\)$', suffix)
        count = int(calls[1]) if calls else 1
        if count < 1:
            raise ValueError('invalid call count')
        rows.append({'line': line_number, 'depth': indent // 2,
                     'elapsedMs': int(digits), 'name': name, 'calls': count,
                     'details': suffix.strip()})
    if not rows:
        raise ValueError('no recognized RA_PROFILE spans; do not infer zero cost')
    return {'scope': 'native elapsed spans; parent/child overlap; filtered and rounded; NOT CPU, browser latency, or additive costs',
            'spanRows': len(rows), 'rows': rows,
            'largestIndividualRows': sorted(rows, key=lambda r: r['elapsedMs'], reverse=True)[:30],
            'releaseAcceptance': False}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    report = summarize(args.input.read_text())
    with args.output.open('x') as output:
        output.write(json.dumps(report, indent=2) + '\n')
