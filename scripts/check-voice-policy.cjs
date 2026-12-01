// Release gate shared by web build and Tauri beforeBuildCommand.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const prohibited=[/\bspeechSynthesis\s*(?:\?\.)?\s*\.\s*speak\s*\(/,/\bnew\s+SpeechSynthesisUtterance\s*\(/,/\bAVSpeechSynthesizer\b/,/\bNSSpeechSynthesizer\b/,/value=["']browser_native["']/];
let scanned=0;const failures=[];
function visit(dir){if(!fs.existsSync(dir))return;for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(['node_modules','target','__tests__'].includes(entry.name))continue;const f=path.join(dir,entry.name);if(entry.isDirectory())visit(f);else if(/\.(?:tsx?|jsx?|mjs|cjs|rs|swift)$/.test(f)){scanned++;const s=fs.readFileSync(f,'utf8');if(prohibited.some(p=>p.test(s)))failures.push(path.relative(root,f));}}}
visit(path.join(root,'src'));visit(path.join(root,'src-tauri','src'));
if(failures.length){console.error('Native/system voice is prohibited:',failures.join(', '));process.exitCode=1;}else console.log('Voice policy gate passed:',scanned,'source files; no native synthesis or native voice selector.');
