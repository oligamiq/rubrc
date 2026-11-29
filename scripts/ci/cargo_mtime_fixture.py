"""Native Cargo timestamp mechanism fixture; not a browser performance benchmark.
Uses a fresh persistent directory and no network/dependencies. Demonstrates the
observed VFS write_file semantics (changed bytes, unchanged mtime), then realtime
mtime correction. Never cleans or touches existing projects.
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time

root = Path(sys.argv[1]).resolve()
root.mkdir(exist_ok=False, parents=True)
(root / 'src').mkdir()
(root / 'Cargo.toml').write_text('[package]\nname="cargo-mtime-fixture"\nversion="0.0.0"\nedition="2024"\n[workspace]\n')
source = root / 'src/main.rs'
rows = []

def observe(label, expected):
    p = subprocess.run(['cargo', 'run', '--offline', '--quiet'], cwd=root, capture_output=True, text=True)
    row = {'label':label,'exitCode':p.returncode,'stdout':p.stdout,'stderr':p.stderr,
           'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceMtimeNs':source.stat().st_mtime_ns,
           'expectedStdout':expected+'\n'}
    rows.append(row)
    (root / 'result.json').write_text(json.dumps({'scope':'native Cargo mechanism only, not merged Wasm proof','observations':rows},indent=2)+'\n')
    if p.returncode or p.stdout != expected+'\n':
        raise AssertionError(row)

source.write_text('fn main(){println!("BASE");}\n')
os.utime(source, ns=(0,0))
observe('initial_epoch_source','BASE')
source.write_text('fn main(){println!("EDIT");}\n')
os.utime(source, ns=(0,0))
observe('changed_bytes_unchanged_mtime','BASE')
now=time.time_ns()
os.utime(source, ns=(now,now))
observe('same_edited_bytes_realtime_mtime','EDIT')
observe('unchanged_after_fix','EDIT')
print(json.dumps(rows,indent=2))
