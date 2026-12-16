"""Produce non-executable diagnostic Wasm slices, keeping original function indices.

Other bodies become unreachable; data/element/start/data-count/custom sections are
removed. This is for wasm-tools print ONLY, not execution or validation. Offsets
in sliced disassembly differ; metadata records original and sliced body starts.
"""
import argparse
import hashlib
import json
from pathlib import Path


def read_uleb(data, pos):
    value = 0
    for shift in range(0, 70, 7):
        byte = data[pos]
        pos += 1
        value |= (byte & 127) << shift
        if not byte & 128:
            return value, pos
    raise ValueError('overlong unsigned LEB')


def uleb(value):
    out = bytearray()
    while value >= 128:
        out.append((value & 127) | 128)
        value >>= 7
    out.append(value)
    return bytes(out)


def import_function_count(data, pos):
    count, pos = read_uleb(data, pos)
    funcs = 0
    for _ in range(count):
        for _ in range(2):
            size, pos = read_uleb(data, pos)
            pos += size
        kind = data[pos]
        pos += 1
        if kind == 0:
            _, pos = read_uleb(data, pos)
            funcs += 1
        elif kind in (1, 2):
            if kind == 1:
                if data[pos] not in (0x70, 0x6f):
                    raise ValueError('unsupported typed table import')
                pos += 1
            flags, pos = read_uleb(data, pos)
            if flags & ~7:
                raise ValueError('unsupported memory/table limits')
            _, pos = read_uleb(data, pos)
            if flags & 1:
                _, pos = read_uleb(data, pos)
        elif kind == 3:
            if data[pos] in (0x63, 0x64):
                raise ValueError('unsupported typed global import')
            pos += 2
        elif kind == 4:
            _, pos = read_uleb(data, pos)
            _, pos = read_uleb(data, pos)
        else:
            raise ValueError(f'unsupported import kind {kind}')
    return funcs


def extract(data, selected):
    if data[:8] != b'\x00asm\x01\x00\x00\x00':
        raise ValueError('expected Wasm core binary')
    output = bytearray(data[:8])
    pos, imports, metadata = 8, 0, []
    while pos < len(data):
        section = data[pos]
        length, start = read_uleb(data, pos + 1)
        end = start + length
        if end > len(data):
            raise ValueError('truncated section')
        if section == 2:
            imports = import_function_count(data, start)
        if section == 10:
            count, cursor = read_uleb(data, start)
            payload = bytearray(uleb(count))
            for ordinal in range(count):
                size, body = read_uleb(data, cursor)
                cursor = body + size
                if cursor > end:
                    raise ValueError('truncated function')
                index = imports + ordinal
                replacement = data[body:cursor] if index in selected else b'\x00\x00\x0b'
                payload.extend(uleb(len(replacement)))
                if index in selected:
                    metadata.append({'index': index, 'originalBodyStart': body,
                                     'originalBodyEnd': cursor, 'slicePayloadOffset': len(payload)})
                payload.extend(replacement)
            if cursor != end:
                raise ValueError('code section trailing bytes')
            prefix = bytes([10]) + uleb(len(payload))
            payload_start = len(output) + len(prefix)
            for row in metadata:
                row['sliceBodyStart'] = payload_start + row.pop('slicePayloadOffset')
            output.extend(prefix)
            output.extend(payload)
        elif section not in (0, 8, 9, 11, 12):
            output.extend(data[pos:end])
        pos = end
    missing = selected - {r['index'] for r in metadata}
    if missing:
        raise ValueError(f'no defined function body for indices {sorted(missing)}')
    return bytes(output), {'sourceSha256': hashlib.sha256(data).hexdigest(),
                           'importedFunctions': imports, 'functions': metadata,
                           'warning': 'NON-EXECUTABLE diagnostic slice; original indices, changed offsets'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('functions', nargs='+', type=int)
    args = parser.parse_args()
    if args.output.exists() or args.output.with_suffix('.json').exists():
        parser.error('refusing to overwrite existing diagnostic output')
    binary, metadata = extract(args.input.read_bytes(), set(args.functions))
    args.output.write_bytes(binary)
    args.output.with_suffix('.json').write_text(json.dumps(metadata, indent=2) + '\n')
