import gc
import hashlib
import json
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from pulso_espeak_pool import LibraryPool, install_static_espeak


class Function:
    def __call__(self, *args):
        return 22050


class Image:
    def __init__(self, handle):
        self._handle = handle
        self.espeak_Initialize = Function()
        self.espeak_Terminate = Function()


class PoolTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        pool = self.root / 'pulso-espeak-pool'
        pool.mkdir()
        entries = {}
        for i in range(2):
            name = f'instance-{i}.dylib'
            data = f'fixture-{i}'.encode()
            (pool / name).write_bytes(data)
            entries[name] = hashlib.sha256(data).hexdigest()
        (pool / 'manifest.json').write_text(json.dumps({'libraries': entries}))
        data = self.root / 'espeakng_loader/espeak-ng-data'
        data.mkdir(parents=True)
        (data / 'phontab').write_bytes(b'fixture')

    def tearDown(self):
        self.tmp.cleanup()

    def test_reject_tampered_library(self):
        (self.root / 'pulso-espeak-pool/instance-0.dylib').write_bytes(b'changed')
        with self.assertRaisesRegex(RuntimeError, 'hash mismatch'):
            LibraryPool(self.root / 'pulso-espeak-pool')

    def test_bounded_distinct_images_and_reuse(self):
        class API:
            pass
        calls = []
        def load(path):
            calls.append(path)
            return Image(len(calls))
        with patch('ctypes.cdll.LoadLibrary', side_effect=load), patch('_ctypes.dlclose') as close:
            pool = install_static_espeak(API, self.root)
            a, b = API('original'), API('original')
            self.assertNotEqual(calls[0], calls[1])
            with self.assertRaisesRegex(RuntimeError, 'instance limit'):
                API('original')
            del a
            gc.collect()
            c = API('original')
            self.assertEqual(calls[0], calls[2])
            del b, c
            gc.collect()
            self.assertEqual(len(pool.available), 2)
            self.assertEqual(close.call_count, 3)
            self.assertEqual(len(list((self.root / 'pulso-espeak-pool').glob('*.dylib'))), 2)

    def test_load_failure_releases_slot(self):
        class API:
            pass
        with patch('ctypes.cdll.LoadLibrary', side_effect=OSError('fixture failure')):
            pool = install_static_espeak(API, self.root)
            with self.assertRaises(OSError):
                API('original')
            self.assertEqual(len(pool.available), 2)

    def test_concurrent_allocations_are_distinct(self):
        pool = LibraryPool(self.root / 'pulso-espeak-pool')
        barrier = threading.Barrier(2)
        def lease(_):
            slot, path = pool.acquire()
            barrier.wait(timeout=2)
            pool.release(slot)
            return path
        with ThreadPoolExecutor(2) as threads:
            paths = list(threads.map(lease, range(2)))
        self.assertNotEqual(*paths)


if __name__ == '__main__':
    unittest.main()
