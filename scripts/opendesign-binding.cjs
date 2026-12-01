// Operational identity and revision contract. No dependency on MESA or preview transport.
const {createHash} = require('node:crypto');
const PAGE_IDS = ['abertura','conceito','lugar','linguagem','estudo','execucao','escopo','investimento','sequencia'];
const SCOPE = {workspaceId:'mena',projectId:'mena-livva-tatuape-2026-v02'};
const RUNTIME_PROJECT = 'pulso-mena-livva-v02-lab';
function projectVersion(inventory) {
  return createHash('sha256').update(JSON.stringify(inventory.map(f=>[f.name,f.size,f.mtime]).sort((a,b)=>a[0].localeCompare(b[0])))).digest('hex');
}
module.exports={PAGE_IDS,SCOPE,RUNTIME_PROJECT,projectVersion};
