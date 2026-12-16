"""Regression tests for exact diagnostic input extraction, not performance."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from prepare_native_startup_workload import extract, prepare


class WorkloadTests(unittest.TestCase):
    def test_literal_bytes_preserved(self):
        source = '// 日本語\nfn main() {}\n'
        self.assertEqual(extract(f'export const default_value = `{source}`;\n'), source)

    def test_nonliteral_templates_fail_closed(self):
        for text in ['export const default_value = `${value}`;',
                     'export const default_value = `a\\n`;',
                     'export const default_value = `a` + `b`;',
                     'const default_value = `a`;',
                     'export const default_value = `a`; run();']:
            with self.subTest(text=text), self.assertRaises(ValueError):
                extract(text)

    def test_manifest_matches_written_bytes_and_refuses_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            config = root / 'config.ts'
            config.write_text('export const default_value = `fn main() {}\n`;\n')
            output = root / 'workload'
            report = prepare(config, output)
            source = (output / 'src/main.rs').read_bytes()
            self.assertEqual(report['sourceSha256'], hashlib.sha256(source).hexdigest())
            self.assertEqual(report['configSha256'], hashlib.sha256(config.read_bytes()).hexdigest())
            self.assertEqual(report['sourceBytes'], len(source))
            self.assertEqual(json.loads((output / 'workload-identity.json').read_text()), report)
            with self.assertRaises(FileExistsError):
                prepare(config, output)
            self.assertEqual((output / 'src/main.rs').read_bytes(), source)

    def test_invalid_source_does_not_create_output(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            config = root / 'config.ts'
            config.write_text('export const default_value = `${x}`;')
            with self.assertRaises(ValueError):
                prepare(config, root / 'output')
            self.assertFalse((root / 'output').exists())


if __name__ == '__main__':
    unittest.main()
