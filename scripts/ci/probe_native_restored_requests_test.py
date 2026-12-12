import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from probe_native_restored_requests import read_frame, frame, run, validate_workspace_discovery


class FramingTests(unittest.TestCase):
    def test_utf8_byte_length_and_consecutive_frames(self):
        messages = [{'id': 1, 'result': '日本語'}, {'method': 'exit'}]
        stream = io.BytesIO(b''.join(frame(x) for x in messages))
        self.assertEqual([read_frame(stream), read_frame(stream)], messages)

    def test_invalid_or_truncated_frame_rejected(self):
        for data in [b'\r\n{}', b'Content-Length: -1\r\n\r\n',
                     b'Content-Length: 999999999\r\n\r\n',
                     b'Content-Length: 20\r\n\r\n{}',
                     b'Content-Length: 2\r\nContent-Length: 2\r\n\r\n{}']:
            with self.subTest(data=data), self.assertRaises((ValueError, EOFError)):
                read_frame(io.BytesIO(data))

    def test_short_reads_are_accumulated(self):
        class Short(io.BytesIO):
            def read(self, n=-1): return super().read(min(n, 2))
        message = {'id': 3, 'result': ['Vec']}
        self.assertEqual(read_frame(Short(frame(message))), message)


class DiscoveryTests(unittest.TestCase):
    def test_parent_project_shadows_local_manifest(self):
        for name in ['rust-project.json', '.rust-project.json']:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                workspace = root / 'workload'
                workspace.mkdir()
                (workspace / 'Cargo.toml').write_text('[workspace]\n')
                validate_workspace_discovery(workspace)
                (root / name).write_text('{"crates":[]}')
                with self.assertRaisesRegex(ValueError, 'shadow'):
                    validate_workspace_discovery(workspace)

    def test_sibling_generator_does_not_shadow(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'workload').mkdir()
            (root / 'workload/Cargo.toml').write_text('[workspace]\n')
            (root / 'cache-generator').mkdir()
            (root / 'cache-generator/rust-project.json').write_text('{"crates":[]}')
            validate_workspace_discovery(root / 'workload')


class DriverTests(unittest.TestCase):
    def test_real_subprocess_transport_and_freshness(self):
        self.exercise_peer()

    def test_truncated_execution_audit_rejected(self):
        self.exercise_peer(dropped=1, error='truncated restored execution audit')

    def test_missing_standard_completion_rejected(self):
        self.exercise_peer(label='NotVec', error='std Vec completion missing')

    def test_recomputed_defmaps_rejected(self):
        self.exercise_peer(recomputed=1, error='restored defmap reuse not proven')

    def test_worker_panic_even_after_responses_rejected(self):
        self.exercise_peer(panic=True, error='worker panic')

    def test_empty_hints_rejected(self):
        self.exercise_peer(empty=True, error='missing inlay response')

    def exercise_peer(self, dropped=0, label='Vec', recomputed=0, error=None, panic=False, empty=False):
        # Fake protocol peer, not an analyzer correctness or performance test.
        module_dir = str(Path(__file__).resolve().parent)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            workspace = root / 'workspace'
            (workspace / 'src').mkdir(parents=True)
            (workspace / 'src/main.rs').write_text('fn main() {}\n')
            (workspace / 'Cargo.toml').write_text('[package]\nname="probe"\nversion="0.0.0"\n')
            peer = root / 'peer'
            peer.write_text(f'''#!{sys.executable}
import sys,json
sys.path.insert(0,{module_dir!r})
from probe_native_restored_requests import frame,read_frame
def send(m):
 sys.stdout.buffer.write(frame(m));sys.stdout.buffer.flush()
while True:
 m=read_frame(sys.stdin.buffer);method=m.get('method')
 if method=='initialize':send({{'id':m['id'],'result':{{'capabilities':{{}}}}}})
 elif method=='initialized':
  send({{'id':'progress','method':'window/workDoneProgress/create','params':{{'token':'test'}}}})
  response=read_frame(sys.stdin.buffer)
  assert response['id']=='progress' and response['result'] is None
  send({{'method':'rust-analyzer/stdlibCacheStatus','params':{{'message':'[stdlib-cache] audit: recomputed_defmaps={recomputed}'}}}})
 elif method=='textDocument/inlayHint':send({{'id':m['id'],'result':[] if {empty} else [{{'label':': usize'}}]}})
 elif method=='textDocument/completion':send({{'id':m['id'],'result':{{'items':[{{'label':{label!r}}}]}}}})
 elif method=='textDocument/didChange' and m['params']['textDocument']['version']==3:
  for version in [2,3]:
   send({{'method':'textDocument/publishDiagnostics','params':{{'uri':m['params']['textDocument']['uri'],'version':version,'diagnostics':[{{'code':'E0308','message':'expected i32, found &str'}}]}}}})
 elif method=='shutdown':
  if {panic}: print('worker panicked at fixture', file=sys.stderr, flush=True)
  print('[restored-request-audit] '+json.dumps({{'counts':{{'infer_query':1}},'dropped':{dropped}}}),file=sys.stderr,flush=True)
  send({{'id':m['id'],'result':None}})
 elif method=='exit':break
''')
            peer.chmod(0o700)
            if error:
                with self.assertRaisesRegex(RuntimeError, error):
                    run(peer, root / 'unused-cache', workspace, root / 'result')
                self.assertFalse((root / 'result/result.json').exists())
                return
            run(peer, root / 'unused-cache', workspace, root / 'result')
            result = json.loads((root / 'result/result.json').read_text())
            self.assertTrue(result['passed'])
            self.assertEqual(result['freshDiagnostic']['params']['version'], 3)
            self.assertEqual(result['requestExecutionAudit']['counts'], {'infer_query': 1})
            self.assertFalse(result['releaseAcceptance'])


if __name__ == '__main__': unittest.main()
