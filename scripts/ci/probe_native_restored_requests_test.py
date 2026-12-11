import io
import unittest
from probe_native_restored_requests import read_frame, frame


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


if __name__ == '__main__': unittest.main()
