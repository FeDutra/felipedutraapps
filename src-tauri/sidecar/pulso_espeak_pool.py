"""Use independent, preinstalled eSpeak images inside the signed macOS bundle.

phonemizer normally creates a temporary executable copy to isolate eSpeak's
global state. Sandboxed macOS rejects that generated code. A bounded set of
signed copies gives each live wrapper its own image without weakening policy.
"""
import ctypes
import hashlib
import json
import threading
import weakref
from pathlib import Path


class LibraryPool:
    def __init__(self, root):
        self.root = Path(root).resolve()
        manifest = json.loads((self.root / 'manifest.json').read_text())
        self.paths = []
        for name, digest in manifest['libraries'].items():
            path = (self.root / name).resolve()
            if path.parent != self.root or not path.is_file():
                raise RuntimeError('Invalid installed eSpeak pool path')
            if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
                raise RuntimeError('Installed eSpeak pool hash mismatch')
            self.paths.append(path)
        if not self.paths:
            raise RuntimeError('Installed eSpeak pool is empty')
        self.available = set(range(len(self.paths)))
        self.lock = threading.Lock()

    def acquire(self):
        with self.lock:
            if not self.available:
                raise RuntimeError('eSpeak instance limit reached; retry after the current request')
            slot = min(self.available)
            self.available.remove(slot)
            return slot, self.paths[slot]

    def release(self, slot):
        with self.lock:
            self.available.add(slot)


def install_static_espeak(api_class, runtime_root):
    """Replace only allocation, preserving phonemizer's binding/voice methods."""
    import _ctypes

    root = Path(runtime_root).resolve()
    pool = LibraryPool(root / 'pulso-espeak-pool')
    data = root / 'espeakng_loader' / 'espeak-ng-data'
    if not (data / 'phontab').is_file():
        raise RuntimeError('Bundled eSpeak data is missing')

    def cleanup(library, slot):
        try:
            library.espeak_Terminate()
        finally:
            try:
                _ctypes.dlclose(library._handle)
            finally:
                pool.release(slot)

    def init(self, library, data_path=None):
        self._library = None
        slot, installed_path = pool.acquire()
        loaded = None
        try:
            loaded = ctypes.cdll.LoadLibrary(str(installed_path))
            # The explicit installed data directory avoids path discovery
            # relative to the extra pool directory. No executable is copied.
            selected_data = Path(data_path).resolve() if data_path else data
            init_fn = loaded.espeak_Initialize
            init_fn.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_char_p, ctypes.c_int]
            init_fn.restype = ctypes.c_int
            if init_fn(0x02, 0, str(selected_data).encode(), 0) <= 0:
                raise RuntimeError('Failed to initialize installed eSpeak image')
            self._library = loaded
            self._library_path = Path(library).resolve()
            self._tempdir = None
            # Capture the library and slot, not self; allow collection and
            # reuse without deleting anything from the signed app bundle.
            self._pulso_finalizer = weakref.finalize(self, cleanup, loaded, slot)
        except BaseException:
            if loaded is not None:
                _ctypes.dlclose(loaded._handle)
            pool.release(slot)
            raise

    api_class.__init__ = init
    return pool
