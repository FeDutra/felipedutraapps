// Private executor CLI: no new HTTP write surface and no model inside the engine.
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {PAGE_IDS,RUNTIME_PROJECT,projectVersion} = require('./opendesign-binding.cjs');
const sha = value => createHash('sha256').update(value).digest('hex');
const PILOT = {workspaceId:'mena',projectId:'mena-livva-tatuape-2026-v02',artifactId:'mena-livva-tatuape-2026-v02',runtimeProject:RUNTIME_PROJECT,pages:PAGE_IDS};
const CANARY = {workspaceId:'pulso-lab',projectId:'execution-canary',artifactId:'execution-canary',runtimeProject:'pulso-vps-adapter-canary',pages:['index']};
function api(route, body) {
  // Fixed loopback engine; use Node HTTP like the established read adapter.
  // Managed Gateway fetch fails at transport (socket closes), while this official HTTP route is healthy.
  if(!route.startsWith('/api/')) return Promise.reject(Error('invalid_engine_route'));
  return new Promise((resolve,reject)=>{
    const payload=body ? JSON.stringify(body) : undefined;
    const request=require('node:http').request({hostname:'127.0.0.1',port:7456,path:route,method:payload?'POST':'GET',...(payload?{headers:{'content-type':'application/json','content-length':Buffer.byteLength(payload)}}:{})},response=>{
      let size=0;const chunks=[];
      response.on('data',chunk=>{size+=chunk.length;if(size>8_000_000)return request.destroy(Error('engine_payload_limit'));chunks.push(chunk);});
      response.on('end',()=>response.statusCode>=200&&response.statusCode<300 ? resolve(Buffer.concat(chunks).toString('utf8')) : reject(Error('engine_http_'+response.statusCode)));
      response.on('error',reject);
    });
    request.setTimeout(8000,()=>request.destroy(Error('engine_timeout')));
    request.on('error',reject);
    request.end(payload);
  });
}
async function save(file, value) {
  const handle = await fs.open(file+'.tmp','w',0o600);
  try {await handle.writeFile(JSON.stringify(value));await handle.sync();} finally {await handle.close();}
  await fs.rename(file+'.tmp',file);
  const directory=await fs.open(path.dirname(file),'r');
  try {await directory.sync();} finally {await directory.close();}
}
function validate(request, content, binding) {
  if(!request || request.workspaceId!==binding.workspaceId || request.projectId!==binding.projectId || request.artifactId!==binding.artifactId) throw Error('context_mismatch');
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(request.id||'') || !binding.pages.includes(request.pageId) || !/^[a-f0-9]{64}$/.test(request.baseVersion||'') || typeof request.instruction!=='string' || !request.instruction.trim() || request.instruction.length>10000) throw Error('invalid_revision');
  if(!['agent','preview'].includes(request.origin) || request.status!=='requested') throw Error('invalid_revision');
  if(request.engine?.id!=='open-design' || request.engine.location!=='vps' || request.engine.projectId!==binding.runtimeProject) throw Error('engine_mismatch');
  if(typeof content!=='string' || !content.trim() || Buffer.byteLength(content)>2_000_000) throw Error('invalid_content');
}
async function execute(request, content, {stateDir, binding=PILOT, transport=api}={}) {
  validate(request,content,binding);
  if(!stateDir) throw Error('state_directory_required');
  const projectDir=path.join(stateDir,sha(binding.workspaceId+'\0'+binding.projectId));
  await fs.mkdir(projectDir,{recursive:true,mode:0o700});
  const lock=path.join(projectDir,'writer.lock');
  // A lock covers the whole project, not just one page or request.
  const handle=await fs.open(lock,'wx',0o600).catch(error=>{if(error.code==='EEXIST')throw Error('project_busy');throw error});
  const receiptFile=path.join(projectDir,request.id+'.json');
  const fingerprint=sha(JSON.stringify({workspaceId:request.workspaceId,projectId:request.projectId,artifactId:request.artifactId,id:request.id,pageId:request.pageId,baseVersion:request.baseVersion,instruction:request.instruction.trim(),origin:request.origin,engine:request.engine,contentSha256:sha(content)}));
  try {
    let previous;
    try {previous=JSON.parse(await fs.readFile(receiptFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    if(previous){
      if(previous.fingerprint!==fingerprint) throw Error('idempotency_conflict');
      if(previous.status==='completed') return previous;
      throw Error('needs_reconciliation');
    }
    const root='/api/projects/'+binding.runtimeProject+'/files';
    const inventory=async()=>JSON.parse(await transport(root)).files;
    if(projectVersion(await inventory())!==request.baseVersion) throw Error('revision_conflict');
    const oldContent=await transport(root+'/'+request.pageId+'.html');
    const journal={schemaVersion:1,request,fingerprint,status:'prepared',beforeSha256:sha(oldContent),afterSha256:sha(content),backup:oldContent};
    // Persist request and rollback bytes before any mutation/acknowledgment.
    await save(receiptFile,journal);
    if(projectVersion(await inventory())!==request.baseVersion) throw Error('revision_conflict');
    journal.status='executing';await save(receiptFile,journal);
    const result=JSON.parse(await transport(root,{name:request.pageId+'.html',content,source:'manual',versionLabel:'PULSO '+request.id,versionPrompt:request.instruction.trim()}));
    if(result.versionWarning || !result.version?.id) throw Error('version_not_confirmed');
    if(sha(await transport(root+'/'+request.pageId+'.html'))!==sha(content)) throw Error('write_not_confirmed');
    const receipt={...journal,status:'completed',versionId:result.version.id,versionNumber:result.version.version,newVersion:projectVersion(await inventory()),approved:false,completedAt:new Date().toISOString()};
    await save(receiptFile,receipt);
    return receipt;
  } finally {await handle.close();await fs.unlink(lock);}
}
module.exports={execute,api,PILOT,CANARY};
if(require.main===module) (async()=>{
  const [requestFile,contentFile,mode]=process.argv.slice(2);
  if(requestFile==='--inspect') {
    if(contentFile && contentFile!=='--canary') throw Error('invalid_mode');
    const binding=contentFile==='--canary'?CANARY:PILOT;
    const inventory=JSON.parse(await api('/api/projects/'+binding.runtimeProject+'/files')).files;
    process.stdout.write(JSON.stringify({binding,baseVersion:projectVersion(inventory),skillRef:'opendesign-backstage',engine:{id:'open-design',location:'vps',projectId:binding.runtimeProject},writeSurface:'private-cli',clientVerified:false})+'\n');
    return;
  }
  if(!requestFile||!contentFile|| (mode && mode!=='--canary')) throw Error('usage: node scripts/opendesign-execute.cjs request.json page.html [--canary]');
  const receipt=await execute(JSON.parse(await fs.readFile(requestFile,'utf8')),await fs.readFile(contentFile,'utf8'),{stateDir:path.resolve(__dirname,'../.preview-private/execution'),binding:mode==='--canary'?CANARY:PILOT});
  const {backup,request,fingerprint,...summary}=receipt;
  process.stdout.write(JSON.stringify(summary)+'\n');
})().catch(error=>{process.stderr.write(error.message+'\n');process.exitCode=1});
