import unittest
from summarize_native_query_profile import summarize


def row(depth, ms, name, suffix=''):
    return ' ' * (2 * depth + 3) + f'{ms:5}ms {name:<6}' + suffix


class ProfileTests(unittest.TestCase):
    def test_depth_width_and_overlapping_rows(self):
        text = '\n'.join(['warning: unrelated', row(0, 123456, 'parent'),
                          row(1, 15, 'infer_query', ' (3 calls)'), row(2, 12, 'nested')])
        report = summarize(text)
        self.assertEqual([r['depth'] for r in report['rows']], [0, 1, 2])
        self.assertEqual(report['rows'][1]['calls'], 3)
        self.assertEqual(report['largestIndividualRows'][0]['elapsedMs'], 123456)
        self.assertFalse(report['releaseAcceptance'])
        self.assertNotIn('totalMs', report)

    def test_missing_spans_is_not_zero(self):
        with self.assertRaises(ValueError):
            summarize('Loading workspace...\nno spans\n')

    def test_invalid_indent_fails(self):
        with self.assertRaises(ValueError):
            summarize(' ' + row(0, 18, 'infer_query'))

    def test_zero_calls_fails(self):
        with self.assertRaises(ValueError):
            summarize(row(0, 18, 'infer_query', ' (0 calls)'))


if __name__ == '__main__':
    unittest.main()
