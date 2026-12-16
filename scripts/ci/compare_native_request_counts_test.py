import unittest
from compare_native_request_counts import compare


class CountTests(unittest.TestCase):
    def result(self, counts, source='same'):
        return {'sourceSha256': source, 'requestExecutionAudit': {'counts': counts}}

    def test_missing_names_and_new_names(self):
        report = compare(self.result({'attributes': 100, 'gone': 2}), self.result({'attributes': 5, 'new': 3}))
        rows = {row['name']: row for row in report['rows']}
        self.assertEqual(rows['attributes']['delta'], -95)
        self.assertEqual(rows['gone']['after'], 0)
        self.assertEqual(rows['new']['before'], 0)
        self.assertFalse(report['releaseAcceptance'])
        self.assertNotIn('savedMs', report)

    def test_different_workload_rejected(self):
        with self.assertRaises(ValueError): compare(self.result({}, 'a'), self.result({}, 'b'))


if __name__ == '__main__': unittest.main()
