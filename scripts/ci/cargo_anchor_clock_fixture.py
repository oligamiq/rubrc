"""Isolated native Cargo proof of dep-info clock mismatch; no browser claims.
Creates only a fresh project; intentional metadata mutations are fixture inputs,
never a proposed runtime workaround. Run with a new output directory.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

root = Path(sys.argv[1]).resolve()
root.mkdir(parents=True, exist_ok=False)
(root / 'src').mkdir()
(root / 'Cargo.toml').write_text('[package]\nname="anchor-clock-fixture"\nversion="0.0.0"\nedition="2024"\n[workspace]\n')
source = root / 'src/main.rs'
source.write_text('fn main(){println!("ANCHOR");}\n')
rows=[]
def run(label, fresh):
    p=subprocess.run(['cargo','run','--offline','--message-format=json'],cwd=root,capture_output=True,text=True)
    artifacts=[]
    for line in p.stdout.splitlines():
        if line.startswith('{'):
            row=json.loads(line)
            if row.get('reason')=='compiler-artifact': artifacts.append(row)
    result={'label':label,'exitCode':p.returncode,'stdout':p.stdout,'stderr':p.stderr,
            'freshFlags':[a['fresh'] for a in artifacts],'sourceMtimeNs':source.stat().st_mtime_ns}
    rows.append(result)
    (root/'result.json').write_text(json.dumps({'scope':'native Cargo anchor-clock mechanism only','runs':rows},indent=2)+'\n')
    assert p.returncode==0 and 'ANCHOR' in p.stdout
    assert result['freshFlags']==[fresh], result
run('initial',False)
run('unchanged_real_clock',True)
# Fixed project path known to this fixture; no discovery of external files.
anchors=list((root/'target/debug/.fingerprint').glob('anchor-clock-fixture-*/dep-bin-anchor-clock-fixture'))
assert len(anchors)==1, anchors
anchor=anchors[0]
original=anchor.stat().st_mtime_ns
os.utime(anchor,ns=(1,1))
run('unchanged_source_but_epoch_dep_info',False)
run('rebuilt_with_host_clock',True)
print(json.dumps({'anchorRelativePath':str(anchor.relative_to(root)),'originalAnchorMtimeNs':original,'runs':rows},indent=2))
