"""Extract exact browser default source for native diagnostic profiling only."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def extract(text):
    match = re.fullmatch(r'export const default_value = `([^`]*)`;\s*', text)
    if not match or '${' in match[1] or '\\' in match[1]:
        raise ValueError('unsupported template: require literal default source')
    return match[1]


def prepare(config, output):
    data = config.read_bytes()
    source = extract(data.decode('utf-8')).encode('utf-8')
    output.mkdir(exist_ok=False, parents=True)
    (output / 'src').mkdir()
    (output / 'src/main.rs').write_bytes(source)
    (output / 'Cargo.toml').write_text('[package]\nname = "rubrc_main"\nversion = "0.0.0"\nedition = "2021"\n\n[workspace]\n')
    report = {'scope': 'exact browser default source only; native diagnostic, not browser timing or coherent cache proof',
              'configSha256': hashlib.sha256(data).hexdigest(),
              'sourceSha256': hashlib.sha256(source).hexdigest(), 'sourceBytes': len(source),
              'edition': '2021', 'dependencies': [],
              'limitations': 'Native host target/sysroot differs unless explicitly configured; record analyzer/toolchain/flags separately.'}
    (output / 'workload-identity.json').write_text(json.dumps(report, indent=2) + '\n')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    print(json.dumps(prepare(args.config, args.output), indent=2))
