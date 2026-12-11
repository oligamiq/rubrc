import unittest
from audit_native_request_phases import audit


def status(text):
    return {'direction': 'receive', 'message': {'method': 'rust-analyzer/stdlibCacheStatus', 'params': {'message': '[stdlib-cache] ' + text}}}


def sent(method):
    return {'direction': 'send', 'message': {'method': method}}


class PhaseTests(unittest.TestCase):
    def fixture(self):
        return [status('loaded:'), status('merged:'), status('audit:'), sent('textDocument/didOpen'), sent('shutdown')]

    def test_one_window(self):
        self.assertTrue(audit(self.fixture())['passed'])

    def test_repeated_audit_would_clear_counts(self):
        rows = self.fixture()
        rows.insert(4, status('audit:'))
        with self.assertRaises(ValueError): audit(rows)

    def test_wrong_order(self):
        rows = self.fixture()
        rows[2], rows[3] = rows[3], rows[2]
        with self.assertRaises(ValueError): audit(rows)

    def test_no_merge_rejected(self):
        with self.assertRaises(ValueError): audit([row for i, row in enumerate(self.fixture()) if i != 1])


if __name__ == '__main__': unittest.main()
