const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/tauri-build.yml'), 'utf8');
const buildScript = fs.readFileSync(path.join(root, 'scripts/build-kokoro-sidecar-macos.sh'), 'utf8');
const lock = fs.readFileSync(path.join(root, 'src-tauri/sidecar/requirements-build.lock'), 'utf8');
const packageVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const tauriVersion = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8')).version;
const cargo = fs.readFileSync(path.join(root, 'src-tauri/Cargo.toml'), 'utf8');
const cargoLock = fs.readFileSync(path.join(root, 'src-tauri/Cargo.lock'), 'utf8');

const tests = [
  ['dual macOS targets', /x86_64-apple-darwin/.test(workflow) && /aarch64-apple-darwin/.test(workflow)],
  ['native sidecar build is mandatory', /build-kokoro-sidecar-macos\.sh \$\{\{ matrix\.target \}\}/.test(workflow)],
  ['Intel sidecar is never relabeled as ARM', !/cp .*x86_64.*aarch64/.test(workflow)],
  ['sidecar is verified before and after bundle', (workflow.match(/verify-macos-binary-architecture\.sh/g) || []).length >= 3],
  ['build rejects cross-architecture host', /Native sidecar build required/.test(buildScript)],
  ['build dependencies are fully pinned', lock.split('\n').filter((line) => line && !line.startsWith('#')).every((line) => /^[a-z0-9-]+==[^=]+$/i.test(line))],
  ['voice runtime contract is pinned', /kokoro-onnx==0\.5\.0/.test(lock) && /numpy==2\.4\.6/.test(lock) && /onnxruntime==1\.22\.1/.test(lock) && /soundfile==0\.14\.0/.test(lock)],
  ['release version is consistent', /^0\.1\.[0-9]+$/.test(packageVersion) && tauriVersion === packageVersion && new RegExp(`version = "${packageVersion.replaceAll('.', '\\.')}"`).test(cargo) && new RegExp(`name = "app"\\nversion = "${packageVersion.replaceAll('.', '\\.')}"`).test(cargoLock)],
];

for (const [name, passed] of tests) {
  if (!passed) throw new Error(`FAIL: ${name}`);
  console.log(`PASS: ${name}`);
}

console.log(`${tests.length} native release contract checks passed.`);
