# Native CI portability repair · 16/12/2026

Run 49914912656 failed on both Intel and Apple Silicon before Rust compilation:
the required preview CSP browser check imported Playwright from the operator's
OpenClaw installation and fixed Chromium to a Linux-only path. The next required
working-context check had the same external dependency on esbuild.

Repair: declare pinned project dev dependencies, use their module names, install
Chromium through Playwright in CI, and permit an explicit local Chromium path via
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. All security and working-context checks remain
mandatory. No dependency on an OpenClaw installation on GitHub runners.

This is packaging-only; deployed API and Hosting remain on 01d0a71e. A new CI
artifact is not installation evidence. The last recorded iMac app is 0.1.9.

The automatic plugin reload returned UNAVAILABLE (mutation authority no longer
active). Plugin inspection and node status were explicitly refused because this
continuation was not owner-originated. Do not retry those tools or use shell as
an alternative to the denied plugin/configuration/device operations. Activation
of Nati's wrappers and native iMac installation remain blocked until official
owner authority is restored. Google consent and WhatsApp QR remain user gestures,
not evidence of a technical repair being completed.

Validation: preview-security browser transport gate passed; working-context 5 cases passed; voice policy scanned 416 source files; 11 canonical agent glyphs passed. Managed Chromium check and CI result are recorded in the continuation receipt.
