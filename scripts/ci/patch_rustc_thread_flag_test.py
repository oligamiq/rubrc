import subprocess
import tempfile
import unittest
from pathlib import Path
from patch_rustc_thread_flag import patch

WAT = '''(module (global $flag (mut i32) (i32.const 0))
(func $work (result i32) i32.const 7)
(func (export "run") (result i32) (local $value i32) call $work local.set $value global.get $flag if (result i32) i32.const 0 else local.get $value end)
(func (export "poison") i32.const 1 global.set $flag))'''


class PatchTest(unittest.TestCase):
    def test_reused_worker_preserves_first_result_and_clears_stale_exit(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root/'in.wat').write_text(WAT)
            subprocess.run(['wasm-tools','parse',str(root/'in.wat'),'-o',str(root/'in.wasm')],check=True)
            data = (root/'in.wasm').read_bytes()
            (root/'fixed.wasm').write_bytes(patch(data,1,0,0))
            subprocess.run(['wasm-tools','validate',str(root/'fixed.wasm')],check=True)
            js = '''const fs=require('fs'),assert=require('node:assert/strict');
for(const [p,expected] of [[process.argv[1],0],[process.argv[2],7]]){const x=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(p))).exports;assert.equal(x.run(),7);x.poison();assert.equal(x.run(),expected);}'''
            subprocess.run(['node','-e',js,str(root/'in.wasm'),str(root/'fixed.wasm')],check=True)
            with self.assertRaises(ValueError):
                patch(data,99,0,0)


if __name__ == '__main__':
    unittest.main()
