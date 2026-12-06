#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

npm run pulso:setup

case "$(uname -m)" in
  x86_64) target='x86_64-apple-darwin' ;;
  arm64) target='aarch64-apple-darwin' ;;
  *)
    echo "Unsupported macOS architecture: $(uname -m)" >&2
    exit 2
    ;;
esac

exec "$repo_root/scripts/build-kokoro-sidecar-macos.sh" "$target"
