'use strict';
const fs=require('node:fs');
const path=require('node:path');
const common=require('./oss-integration-common.cjs');
const ROOT=path.join(common.STATE_ROOT,'meetily');
const PILOT='/root/.openclaw/workspace/artifacts/pulso-oss-pilots-20261205/meetily';
let active=false;
function strictId(value,label){const id=common.safeId(value,label);if(!/^[A-Za-z0-9_-]{1,150}$/.test(id))throw Object.assign(Error('invalid_'+label),{status:400});return id;}
function objectDir(contextId,objectId){return path.join(ROOT,'objects',strictId(contextId,'contextId'),strictId(objectId,'objectId'));}
function metaFile(dir){return path.join(dir,'object.json');}
function readMeta(dir){return fs.existsSync(metaFile(dir))?JSON.parse(fs.readFileSync(metaFile(dir),'utf8')):null;}
function writeMeta(dir,value){common.atomicJson(metaFile(dir),value);}
function publicProposal(meta){if(!meta)return null;const proposal=meta.proposal?{...meta.proposal,source:{...meta.proposal.source,exportPath:undefined,audioPath:undefined}}:undefined;return {...meta,export:meta.export?{...meta.export,path:undefined}:undefined,audio:meta.audio?{...meta.audio,path:undefined}:undefined,proposal};}
function createMeetilyApi(){
 return async function handle(req,res,pathname){
  if(!pathname.startsWith('/api/miniapps/meetily'))return false;
  try{
   await common.verifyOwner(req,'meetily-api');
   if(pathname==='/api/miniapps/meetily/status'){
    if(req.method!=='GET')throw Object.assign(Error('method_not_allowed'),{status:405});
    common.send(res,200,{available:fs.existsSync(path.join(PILOT,'bridge.py')),active,upstream:{repository:'https://github.com/Zackriya-Solutions/meetily',tag:'v0.5.0',commit:'9e50dc245157de376b1a9a5b8dcd78a9cde3f2e6',license:'MIT'},effective:{captureEngine:'PULSO MediaRecorder',asrEngine:'rota PULSO vigente',meetilyImport:true,meetilyCapture:false,meetilyAsr:false},limits:['importa exportação já transcrita sem retranscrever','captura e ASR do botão continuam pertencendo à PULSO']});return true;
   }
   const upload=pathname.match(/^\/api\/miniapps\/meetily\/upload\/(export|audio)$/);
   if(upload){
    if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
    const contextId=strictId(req.headers['x-pulso-context-id'],'contextId'),objectId=strictId(req.headers['x-pulso-object-id'],'objectId'),kind=upload[1],dir=objectDir(contextId,objectId);
    const extensions=kind==='export'?['.json']:['.wav','.mp3','.m4a','.mp4','.webm','.ogg','.flac'];
    const name=common.safeName(req.headers['x-pulso-file-name'],extensions),target=path.join(dir,kind+path.extname(name).toLowerCase());
    const stored=await common.storeUpload(req,target,{maxBytes:kind==='export'?20*1024*1024:1024*1024*1024,expectedMime:mime=>kind==='export'?(mime==='application/json'||mime.startsWith('text/')||mime==='application/octet-stream'):(mime.startsWith('audio/')||mime.startsWith('video/')||mime==='application/octet-stream')});
    const previous=readMeta(dir),meta={schema:'pulso.meetily.import.v1',contextId,objectId,status:'uploaded',createdAt:previous?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),...(previous||{}),[kind]:{...stored,name}};
    writeMeta(dir,meta);common.send(res,200,publicProposal(meta));return true;
   }
   if(pathname==='/api/miniapps/meetily/import'){
    if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
    if(active)throw Object.assign(Error('meetily_worker_busy'),{status:429});
    const body=await common.jsonBody(req),contextId=strictId(body.contextId,'contextId'),objectId=strictId(body.objectId,'objectId'),meetingId=strictId(body.meetingId,'meetingId'),dir=objectDir(contextId,objectId),meta=readMeta(dir);
    if(!meta?.export?.path||!meta?.audio?.path)throw Object.assign(Error('export_and_audio_required'),{status:409});
    const output=path.join(dir,'proposal-'+meetingId+'.json');
    active=true;try{
     const {stdout}=await common.runWithInput('python3',[path.join(PILOT,'bridge.py'),'--export',meta.export.path,'--audio',meta.audio.path,'--context-id',contextId,'--meeting-id',meetingId,'--output',output],'',{cwd:PILOT,timeout:60000,maxBuffer:1024*1024});
     const receipt=JSON.parse(stdout),proposal=JSON.parse(fs.readFileSync(output,'utf8'));
     const next={...meta,status:'proposal_ready',meetingId,revision:proposal.revision,receipt,proposal,updatedAt:new Date().toISOString()};writeMeta(dir,next);common.send(res,200,publicProposal(next));
    }finally{active=false;}return true;
   }
   if(pathname==='/api/miniapps/meetily/object'){
    if(req.method!=='GET')throw Object.assign(Error('method_not_allowed'),{status:405});
    const url=new URL(req.url,'http://candidate.local'),contextId=strictId(url.searchParams.get('contextId'),'contextId'),objectId=strictId(url.searchParams.get('objectId'),'objectId'),meta=readMeta(objectDir(contextId,objectId));
    if(!meta)throw Object.assign(Error('object_not_found'),{status:404});common.send(res,200,publicProposal(meta));return true;
   }
   throw Object.assign(Error('route_not_found'),{status:404});
  }catch(error){const failure=common.publicError(error);common.send(res,failure.status,{error:failure.error});return true;}
 };
}
module.exports={createMeetilyApi};
