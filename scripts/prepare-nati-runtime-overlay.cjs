#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');

const consumerRoot='/root/.openclaw/workspace/scripts';
const outputRoot=path.resolve(__dirname,'../runtime-candidate/nati-personal');
const expected={
 'pulso_openclaw_runtime_adapter.mjs':'ca672bb1ec15066efb867d37769e40a5de6950176e8bf4ea46f58d0e52edc9c9',
 'pulso_runtime_authority.mjs':'943ed7226baa78a5bf9de767b330ec6e2e63be0ea32ecfd7526209d59f62476e',
 'pulso_verified_actor.mjs':'348a02999ac512d0a161ead389a9f78c5f44b6022844fd95503849dddc55ce4d',
 'pulso_firestore_worker.py':'129b4a78f9bb98e5bc04424549f8e39f157382b740fbd5639510fccfab558972',
};
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const current=Object.fromEntries(Object.entries(expected).map(([name,sha])=>{
 const source=fs.readFileSync(path.join(consumerRoot,name),'utf8'),actual=digest(source);
 if(actual!==sha)throw Error(`consumer_hash_changed:${name}:${actual}`);
 return [name,source];
}));
const proposed={...current};
proposed['pulso_runtime_authority.mjs']=fs.readFileSync(path.resolve(__dirname,'../runtime-candidate/trusted-member-pilot/pulso_runtime_authority.mjs'),'utf8');

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nati-sharing-overlay-'));let patch='';
try{
 for(const name of Object.keys(expected)){
  const before=path.join(temp,name+'.current'),after=path.join(temp,name+'.proposed');
  fs.writeFileSync(before,current[name]);fs.writeFileSync(after,proposed[name]);
  const result=spawnSync('diff',['-u','--label','a/scripts/'+name,'--label','b/scripts/'+name,before,after],{encoding:'utf8'});
  if(![0,1].includes(result.status))throw Error(`diff_failed:${name}:${result.stderr}`);
  patch+=result.stdout;
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
fs.writeFileSync(path.join(outputRoot,'current-runtime-overlay.patch'),patch);
const manifest={
 schema:2,consumerRoot,generatedAt:new Date().toISOString(),baselineGitSha:'2660296a14290d169ac75d48aea41b70fc95ede7',
 strategy:'Conferir os quatro hashes ativos da implantação 2660296a. Aplicar somente o hunk revisado de autoridade de runtime; adapter, identidade e worker permanecem byte a byte. O worker global processa HOME/OUT canônicos; o worker nati continua restrito à árvore pessoal. Nunca copiar snapshots antigos.',
 files:Object.fromEntries(Object.keys(expected).map(name=>[name,{currentSha256:expected[name],proposedSha256:digest(proposed[name]),changed:current[name]!==proposed[name]}])),
 rollback:'Restaurar o pulso_runtime_authority.mjs capturado imediatamente antes da promoção e reiniciar somente o runtime/worker oficialmente alterado; preservar perfil, agente, dados e backfill.',
};
fs.writeFileSync(path.join(outputRoot,'current-runtime-overlay.json'),JSON.stringify(manifest,null,2)+'\n');
process.stdout.write(JSON.stringify(manifest,null,2)+'\n');
