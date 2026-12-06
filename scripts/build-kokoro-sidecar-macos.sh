#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target="${1:?target is required}"

case "$target" in
  x86_64-apple-darwin) expected_host='x86_64' ;;
  aarch64-apple-darwin) expected_host='arm64' ;;
  *)
    echo "Unsupported macOS target: $target" >&2
    exit 2
    ;;
esac

actual_host="$(uname -m)"
if [[ "$actual_host" != "$expected_host" ]]; then
  echo "Native sidecar build required: target=$target host=$actual_host" >&2
  exit 1
fi

build_root="$(mktemp -d "${TMPDIR:-/tmp}/pulso-kokoro-sidecar.XXXXXX")"
cleanup() {
  rm -rf "$build_root"
}
trap cleanup EXIT

python3 -m venv "$build_root/venv"
"$build_root/venv/bin/python" -m pip install \
  --disable-pip-version-check \
  --requirement "$repo_root/src-tauri/sidecar/requirements-build.lock"

(
  cd "$repo_root/src-tauri/sidecar"
  "$build_root/venv/bin/pyinstaller" \
    --clean \
    --noconfirm \
    --distpath "$build_root/dist" \
    --workpath "$build_root/work" \
    kokoro_runner.spec
)

destination="$repo_root/src-tauri/bin/kokoro_runner-$target"
install -m 0755 "$build_root/dist/kokoro_runner" "$destination"
"$repo_root/scripts/verify-macos-binary-architecture.sh" "$target" "$destination"
shasum -a 256 "$destination"
