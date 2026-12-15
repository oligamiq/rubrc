import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from trace_rustc_flag import instrument

class TraceTest(unittest.TestCase):
    def test_trace_preserves_result_and_records_site(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            wat='''(module (global $flag (export "flag") (mut i32) (i32.const 0)) (func (export "run") (result i32) i32.const 1 global.set $flag i32.const 7))'''
            (p/'a.wat').write_text(wat)
            subprocess.run(['wasm-tools','parse',str(p/'a.wat'),'-o',str(p/'a.wasm')],check=True)
            data=(p/'a.wasm').read_bytes();at=data.index(b'\x41\x01\x24\x00');sites=[{'constantOffset':at,'globalSetOffset':at+2,'afterOffset':at+4}]
            patched=instrument(data,sites,expected_globals=1,flag_global=0)
            (p/'b.wasm').write_bytes(patched)
            subprocess.run(['wasm-tools','validate',str(p/'b.wasm')],check=True)
            subprocess.run(['node','-e',"const fs=require('fs'),a=require('assert/strict');for(const p of process.argv.slice(1)){const e=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(p))).exports;a.equal(e.run(),7);a.equal(e.flag.value,1);}",str(p/'a.wasm'),str(p/'b.wasm')],check=True)
            # New global write carries original byte offset, not a changed PC.
            from trace_rustc_flag import sleb
            self.assertIn(b'\x41'+sleb(at)+b'\x24\x01',patched)
            with self.assertRaises(ValueError):instrument(data,sites,expected_globals=2,flag_global=0)

if __name__=='__main__':unittest.main()
