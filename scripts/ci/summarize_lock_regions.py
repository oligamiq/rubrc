"""Count emitted lock regions in non-executable WAT diagnostics, not runtime calls.

Selected helper indices are specific to the hash-verified dev candidate. This is
static evidence only: no dynamic weighting or claim of legal wider regions.
"""
import argparse
import json
import re
from pathlib import Path


def summarize(text, selected, acquire=1694, release=1699, base=271):
    functions = {}
    current = None
    active = None
    for line in text.splitlines():
        match = re.match(r'  \(func \(;(\d+);\)', line)
        if match:
            if active is not None:
                raise ValueError('unclosed region at next function')
            current = int(match[1]) if int(match[1]) in selected else None
            if current is not None:
                functions[current] = {'regions': [], 'otherCalls': 0}
        if current is None:
            continue
        op = line.strip().split(' ;;')[0]
        if op == f'call {acquire}':
            if active is not None:
                raise ValueError('nested acquire')
            active = {'scalarAccesses': 0, 'atomicAccesses': 0, 'otherCalls': []}
        elif op == f'call {release}':
            if active is None:
                raise ValueError('release without acquire')
            functions[current]['regions'].append(active)
            active = None
        elif re.match(r'(?:i32|i64|f32|f64)\.(?:load|store)', op):
            if active is not None:
                active['scalarAccesses'] += 1
        elif '.atomic.' in op:
            if active is not None:
                active['atomicAccesses'] += 1
        elif op.startswith('call ') and op != f'call {base}':
            functions[current]['otherCalls'] += 1
            if active is not None:
                active['otherCalls'].append(op)
    if active is not None:
        raise ValueError('unclosed final region')
    if set(functions) != set(selected):
        raise ValueError('missing requested functions')
    rows = []
    for index, data in functions.items():
        histogram = {}
        for region in data['regions']:
            size = region['scalarAccesses'] + region['atomicAccesses']
            histogram[size] = histogram.get(size, 0) + 1
        rows.append({'function': index, 'regionCount': len(data['regions']),
                     'accessesPerRegion': histogram, 'otherCalls': data['otherCalls'],
                     'callsWithinRegions': [r for r in data['regions'] if r['otherCalls']]})
    return {'scope': 'static emitted lock-region counts, NOT frequency, speedup or safety proof', 'functions': rows}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('functions', nargs='+', type=int)
    args = parser.parse_args()
    result = summarize(args.input.read_text(), args.functions)
    args.output.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
