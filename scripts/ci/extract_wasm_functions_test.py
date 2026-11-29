import unittest
from extract_wasm_functions import extract, uleb


def section(kind, data):
    return bytes([kind]) + uleb(len(data)) + data


class ExtractTest(unittest.TestCase):
    def test_import_indices_and_offsets(self):
        imports = b'\x01\x01m\x01f\x00\x00'
        body1, body2 = b'\x00\x41\x07\x0b', b'\x00\x41\x09\x0b'
        data = (b'\x00asm\x01\x00\x00\x00' + section(2, imports)
                + section(10, b'\x02' + uleb(len(body1)) + body1 + uleb(len(body2)) + body2)
                + section(11, b'\x00'))
        out, meta = extract(data, {2})
        row = meta['functions'][0]
        self.assertEqual(meta['importedFunctions'], 1)
        self.assertEqual(data[row['originalBodyStart']:row['originalBodyEnd']], body2)
        self.assertEqual(out[row['sliceBodyStart']:row['sliceBodyStart'] + len(body2)], body2)
        self.assertNotIn(body1, out)
        self.assertEqual(row['index'], 2)
        with self.assertRaises(ValueError):
            extract(data, {0})

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            extract(b'bad', {0})


if __name__ == '__main__':
    unittest.main()
