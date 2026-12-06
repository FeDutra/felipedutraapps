const fs=require('node:fs'),cp=require('node:child_process');
const sha=process.env.GITHUB_SHA||process.env.PULSO_BUILD_REVISION||cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/.test(sha))throw Error('release requires full commit SHA');
const record=JSON.stringify({gitSha:sha,version:require('../package.json').version,createdAt:new Date().toISOString()},null,2);
for(const file of ['public/pulso-release.json','src-tauri/resources/pulso-release.json']){fs.mkdirSync(require('node:path').dirname(file),{recursive:true});fs.writeFileSync(file,record+'\n');}
console.log('PULSO build '+sha);
