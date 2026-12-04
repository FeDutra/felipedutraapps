#!/usr/bin/env bash
set -euo pipefail

target="${1:?target is required}"
binary="${2:?binary path is required}"

test -s "$binary"

case "$target" in
  x86_64-apple-darwin)
    expected_pattern='x86_64'
    forbidden_pattern='arm64|aarch64'
    ;;
  aarch64-apple-darwin)
    expected_pattern='arm64|aarch64'
    forbidden_pattern='x86_64'
    ;;
  *)
    echo "Unsupported macOS target: $target" >&2
    exit 2
    ;;
esac

description="$(file "$binary")"
echo "$description"
echo "$description" | grep -Eq 'Mach-O'
echo "$description" | grep -Eq "$expected_pattern"
if echo "$description" | grep -Eq "$forbidden_pattern"; then
  echo "Binary architecture does not match $target: $description" >&2
  exit 1
fi

if command -v lipo >/dev/null 2>&1; then
  architectures="$(lipo -archs "$binary")"
  echo "architectures=$architectures"
  case "$target:$architectures" in
    x86_64-apple-darwin:x86_64|aarch64-apple-darwin:arm64) ;;
    *)
      echo "Expected one native architecture for $target, got: $architectures" >&2
      exit 1
      ;;
  esac
fi
