import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from verify_thread_diagnostic import verify

NEEDLE = 'mainLoopThreads:typeof e==`number`&&Number.isFinite(e)&&e>1?Math.min(4,Math.max(2,Math.floor(e/2))):1'


class ThreadDiagnosticTest(unittest.TestCase):
    def fixture(self, directory):
        source, candidate = Path(directory) / 'source', Path(directory) / 'candidate'
        source.mkdir()
        candidate.mkdir()
        before = 'const config={' + NEEDLE + '};'
        after = before.replace(NEEDLE, 'mainLoopThreads:4')
        for root, js in [(source, before), (candidate, after)]:
            (root / 'bundle.js').write_text(js)
            (root / 'core.wasm').write_bytes(b'unchanged-core')
        metadata = {'source': str(source.resolve()), 'threads': 4, 'file': 'bundle.js',
                    'beforeSha256': hashlib.sha256(before.encode()).hexdigest(),
                    'afterSha256': hashlib.sha256(after.encode()).hexdigest()}
        (candidate / '__analyzer_threads_diagnostic.json').write_text(json.dumps(metadata))
        return source, candidate

    def test_exact_intervention(self):
        with tempfile.TemporaryDirectory() as directory:
            source, candidate = self.fixture(directory)
            self.assertEqual(verify(source, candidate)['unchangedFiles'], 1)

    def test_reject_other_changes(self):
        for name in ['core.wasm', 'extra.js', 'bundle.js']:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as directory:
                source, candidate = self.fixture(directory)
                (candidate / name).write_bytes(b'unexpected')
                with self.assertRaises(AssertionError):
                    verify(source, candidate)


if __name__ == '__main__':
    unittest.main()
