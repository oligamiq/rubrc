"""Exact-core diagnostic experiment: clear stale per-worker rustc exit flag.

Not a production optimizer. Accept only the verified retained core. Preserve all
sections and function indices; prepend i32.const0 global.set9 to rustc thread entry.
"""
import hashlib
import json
import sys
from pathlib import Path
from extract_wasm_functions import read_uleb, uleb

SOURCE_SHA = '1448142480a5d35519f5eb7048e1a4b684cb94ae3bc31ad09ae6bb276a665d25'


def patch(data, index, global_index, imported_functions):
    result = bytearray(data[:8])
    pos = 8
    changed = 0
    while pos < len(data):
        kind = data[pos]
        size, start = read_uleb(data, pos + 1)
        end = start + size
        if kind != 10:
            result.extend(data[pos:end])
        else:
            count, cursor = read_uleb(data, start)
            payload = bytearray(uleb(count))
            for ordinal in range(count):
                length, body = read_uleb(data, cursor)
                cursor = body + length
                original = data[body:cursor]
                if ordinal + imported_functions == index:
                    local_count, instructions = read_uleb(original, 0)
                    for _ in range(local_count):
                        _, instructions = read_uleb(original, instructions)
                        if original[instructions] not in (0x7f, 0x7e, 0x7d, 0x7c):
                            raise ValueError('unsupported local type')
                        instructions += 1
                    original = original[:instructions] + b'\x41\x00\x24' + uleb(global_index) + original[instructions:]
                    changed += 1
                payload.extend(uleb(len(original)))
                payload.extend(original)
            if cursor != end:
                raise ValueError('invalid code section length')
            result.extend(bytes([kind]) + uleb(len(payload)) + payload)
        pos = end
    if changed != 1:
        raise ValueError(f'expected one patched function, got {changed}')
    return bytes(result)


if __name__ == '__main__':
    source, output = map(Path, sys.argv[1:])
    if output.exists() or output.with_suffix('.patch.json').exists():
        raise ValueError('refusing overwrite')
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA:
        raise ValueError('not the verified retained core')
    result = patch(data, 185192, 9, 41)
    output.write_bytes(result)
    output.with_suffix('.patch.json').write_text(json.dumps({'sourceSha256': SOURCE_SHA,
        'patchedSha256': hashlib.sha256(result).hexdigest(), 'function': 185192,
        'global': 9, 'change': 'prepend i32.const0 global.set9',
        'scope': 'diagnostic candidate only; no production/deployment authorization'}, indent=2)+'\n')
