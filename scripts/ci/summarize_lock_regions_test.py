import unittest
from summarize_lock_regions import summarize


class LockRegionTest(unittest.TestCase):
    def test_grouped_scalar_and_separate_atomic(self):
        text = '''  (func (;12;) (type 0)
    call 1694
    call 271
    i32.load
    i64.store offset=8
    call 1699
    call 999
    call 1694
    i32.atomic.rmw.xchg
    call 1699
  )'''
        row = summarize(text, [12])['functions'][0]
        self.assertEqual(row['accessesPerRegion'], {2: 1, 1: 1})
        self.assertEqual(row['otherCalls'], 1)
        self.assertEqual(row['callsWithinRegions'], [])

    def test_fail_closed_on_unbalanced_regions(self):
        for body in ['call 1694', 'call 1699', 'call 1694\ncall 1694']:
            with self.subTest(body=body), self.assertRaises(ValueError):
                summarize('  (func (;12;)\n' + body, [12])

    def test_report_unknown_call_inside_region(self):
        row = summarize('  (func (;12;)\ncall 1694\ncall 555\ncall 1699', [12])['functions'][0]
        self.assertEqual(row['callsWithinRegions'][0]['otherCalls'], ['call 555'])


if __name__ == '__main__':
    unittest.main()
