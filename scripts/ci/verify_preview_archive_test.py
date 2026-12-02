import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from verify_preview_archive import verify


class VerifyPreviewTest(unittest.TestCase):
    def fixture(self, directory):
        root = Path(directory) / 'preview'
        root.mkdir()
        (root / 'index.html').write_bytes(b'hello')
        archive = Path(directory) / 'preview.tar.gz'
        with tarfile.open(archive, 'w:gz') as tar:
            info = tarfile.TarInfo('./index.html')
            info.size = 5
            tar.addfile(info, io.BytesIO(b'hello'))
        return archive, root

    def test_exact(self):
        with tempfile.TemporaryDirectory() as d:
            a, r = self.fixture(d)
            self.assertEqual(verify(a, r)['fileCount'], 1)

    def test_reject_mutation_extra_and_symlink(self):
        for mode in ['mutation', 'extra', 'symlink']:
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as d:
                a, r = self.fixture(d)
                if mode == 'mutation':
                    (r / 'index.html').write_bytes(b'world')
                elif mode == 'extra':
                    (r / 'injected.js').write_bytes(b'x')
                else:
                    (r / 'link').symlink_to(r / 'index.html')
                with self.assertRaises(ValueError):
                    verify(a, r)

    def test_reject_traversal(self):
        with tempfile.TemporaryDirectory() as d:
            a, r = self.fixture(d)
            with tarfile.open(a, 'w:gz') as tar:
                info = tarfile.TarInfo('../escape')
                info.size = 1
                tar.addfile(info, io.BytesIO(b'x'))
            with self.assertRaises(ValueError):
                verify(a, r)


if __name__ == '__main__':
    unittest.main()
