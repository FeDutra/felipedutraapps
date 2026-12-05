'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const common=require('./oss-integration-common.cjs');
const ROOT=path.join(common.STATE_ROOT,'autoclip');
const PILOT='/root/.openclaw/workspace/artifacts/pulso-oss-pilots-20261205/autoclip';
const VIDEO_EXTENSIONS=['.mp4','.mov','.mkv','.webm','.avi'];
let active=false;

function objectDir(contextId,projectId,objectId){return path.join(ROOT,'objects',common.safeId(contextId,'contextId'),common.safeId(projectId,'projectId'),common.safeId(objectId,'objectId'));}
function metaFile(dir){return path.join(dir,'object.json');}
function readMeta(dir){return fs.existsSync(metaFile(dir))?JSON.parse(fs.readFileSync(metaFile(dir),'utf8')):null;}
function writeMeta(dir,value){common.atomicJson(metaFile(dir),value);}
function fileUrl(meta,name){return '/api/miniapps/autoclip/files/'+encodeURIComponent(meta.contextId)+'/'+encodeURIComponent(meta.projectId)+'/'+encodeURIComponent(meta.objectId)+'/'+encodeURIComponent(name)+'?access='+encodeURIComponent(meta.access);}
function publicMeta(meta){
  if(!meta)return null;
  return {...meta,source:meta.source?{...meta.source,path:undefined}:undefined,transcript:meta.transcript?{...meta.transcript,path:undefined}:undefined,outputs:(meta.outputs||[]).map(item=>({...item,path:undefined,url:fileUrl(meta,item.name)}))};
}
function stamp(){return new Date().toISOString();}
async function duration(file){
  const {stdout}=await run('ffprobe',['-v','error','-show_entries','format=duration','-of','json',file],{timeout:20000,maxBuffer:1024*1024});
  const seconds=Number(JSON.parse(stdout).format?.duration);
  if(!Number.isFinite(seconds)||seconds<=0||seconds>4*60*60)throw Object.assign(Error('video_duration_not_supported'),{status:400});
  return seconds;
}
function srtTime(value){const ms=Math.max(0,Math.round(value*1000));const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),r=ms%1000;return [h,m,s].map(n=>String(n).padStart(2,'0')).join(':')+','+String(r).padStart(3,'0');}
function segmentsToSrt(segments){
  return segments.filter(item=>Number.isFinite(Number(item.start))&&Number.isFinite(Number(item.end))&&String(item.text||'').trim()).map((item,index)=>String(index+1)+'\n'+srtTime(Number(item.start))+' --> '+srtTime(Number(item.end))+'\n'+String(item.text).trim().replace(/\r?\n/g,' ')+'\n').join('\n');
}
async function copyOutputs(dir,result){
  const outputDir=path.join(dir,'outputs');fs.mkdirSync(outputDir,{recursive:true,mode:0o700});
  const files=[];
  for(const item of result.outputs||[]){
    for(const [kind,key] of [['video','video_path'],['cover','cover_path'],['kit','kit_path']]){
      const source=item[key];if(!source)continue;
      const ext=path.extname(source).toLowerCase();const name=common.safeName(item.clip_id+'-'+kind+ext);
      const target=path.join(outputDir,name);fs.copyFileSync(source,target);
      const bytes=fs.statSync(target).size;const sha256=crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex');
      files.push({clipId:item.clip_id,kind,name,bytes,sha256,mimeType:kind==='video'?'video/mp4':kind==='cover'?'image/jpeg':'application/zip',title:item.title||item.clip_id});
    }
  }
  return files;
}
function parseIds(requestUrl){
  const url=new URL(requestUrl,'http://candidate.local');
  return {url,contextId:common.safeId(url.searchParams.get('contextId'),'contextId'),projectId:common.safeId(url.searchParams.get('projectId'),'projectId'),objectId:common.safeId(url.searchParams.get('objectId'),'objectId')};
}

function createAutoClipApi(){
  return async function handle(req,res,pathname){
    if(!pathname.startsWith('/api/miniapps/autoclip'))return false;
    try{
      const fileMatch=pathname.match(/^\/api\/miniapps\/autoclip\/files\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/);
      if(fileMatch){
        if(req.method!=='GET'&&req.method!=='HEAD')throw Object.assign(Error('method_not_allowed'),{status:405});
        const contextId=common.safeId(decodeURIComponent(fileMatch[1]),'contextId'),projectId=common.safeId(decodeURIComponent(fileMatch[2]),'projectId'),objectId=common.safeId(decodeURIComponent(fileMatch[3]),'objectId');
        const name=common.safeName(decodeURIComponent(fileMatch[4]));
        const dir=objectDir(contextId,projectId,objectId),meta=readMeta(dir),access=new URL(req.url,'http://candidate.local').searchParams.get('access');
        if(!meta||!access||access!==meta.access)throw Object.assign(Error('file_grant_invalid'),{status:403});
        const item=(meta.outputs||[]).find(value=>value.name===name);if(!item)throw Object.assign(Error('file_not_found'),{status:404});
        const target=path.join(dir,'outputs',name);if(!fs.existsSync(target))throw Object.assign(Error('file_not_found'),{status:404});
        res.writeHead(200,{'content-type':item.mimeType,'content-length':fs.statSync(target).size,'cache-control':'private, no-store','content-disposition':item.kind==='video'?'inline':'attachment; filename*=UTF-8\'\''+encodeURIComponent(name),'accept-ranges':'bytes'});
        if(req.method==='HEAD'){res.end();return true;}fs.createReadStream(target).pipe(res);return true;
      }

      await common.verifyOwner(req,'autoclip-api');
      if(pathname==='/api/miniapps/autoclip/status'){
        if(req.method!=='GET')throw Object.assign(Error('method_not_allowed'),{status:405});
        const url=new URL(req.url,'http://candidate.local');
        if(!url.searchParams.has('objectId')){common.send(res,200,{available:fs.existsSync(path.join(PILOT,'venv312/bin/python')),upstream:{repository:'https://github.com/zhouxiaoka/autoclip',tag:'v1.6.8',sha:'5695814347d7281cb3b871e23fed05ff68c53e79'},capture:false,asr:'PULSO Whisper opcional',editorial:'plano explícito',active});return true;}
        const {contextId,projectId,objectId}=parseIds(req.url),meta=readMeta(objectDir(contextId,projectId,objectId));
        if(!meta)throw Object.assign(Error('object_not_found'),{status:404});common.send(res,200,publicMeta(meta));return true;
      }

      const upload=pathname.match(/^\/api\/miniapps\/autoclip\/upload\/(source|transcript)$/);
      if(upload){
        if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
        if(active)throw Object.assign(Error('autoclip_worker_busy'),{status:429});
        const contextId=common.safeId(req.headers['x-pulso-context-id'],'contextId'),projectId=common.safeId(req.headers['x-pulso-project-id'],'projectId'),objectId=common.safeId(req.headers['x-pulso-object-id'],'objectId');
        const kind=upload[1],extensions=kind==='source'?VIDEO_EXTENSIONS:['.srt'],name=common.safeName(req.headers['x-pulso-file-name'],extensions),dir=objectDir(contextId,projectId,objectId),previous=readMeta(dir);
        if(previous?.status==='rendering'||previous?.status==='completed'||previous?.[kind])throw Object.assign(Error('object_source_immutable_use_new_object'),{status:409});
        const target=path.join(dir,kind+path.extname(name).toLowerCase()),stored=await common.storeUpload(req,target,{maxBytes:kind==='source'?1024*1024*1024:20*1024*1024,expectedMime:mime=>kind==='source'?(/^video\//.test(mime)||mime==='application/octet-stream'):(mime.startsWith('text/')||mime==='application/x-subrip'||mime==='application/octet-stream')});
        if(previous&&previous.contextId!==contextId)throw Object.assign(Error('object_scope_conflict'),{status:409});
        const meta={schema:'pulso.autoclip.object.v1',contextId,projectId,objectId,revision:previous?.revision||0,status:'uploaded',access:previous?.access||common.grant(),createdAt:previous?.createdAt||stamp(),updatedAt:stamp(),...(previous||{}),[kind]:{...stored,name},outputs:previous?.outputs||[]};
        if(kind==='source')meta.durationSeconds=await duration(target);
        writeMeta(dir,meta);common.send(res,200,publicMeta(meta));return true;
      }

      if(pathname==='/api/miniapps/autoclip/transcribe'){
        if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
        if(active)throw Object.assign(Error('autoclip_worker_busy'),{status:429});
        const body=await common.jsonBody(req),contextId=common.safeId(body.contextId,'contextId'),projectId=common.safeId(body.projectId,'projectId'),objectId=common.safeId(body.objectId,'objectId'),dir=objectDir(contextId,projectId,objectId),meta=readMeta(dir);
        if(!meta?.source?.path)throw Object.assign(Error('source_required'),{status:409});
        active=true;try{
          const audio=path.join(dir,'transcription-audio.ogg');
          await run('ffmpeg',['-y','-v','error','-i',meta.source.path,'-vn','-ac','1','-c:a','libopus','-b:a','24k',audio],{timeout:180000,maxBuffer:1024*1024});
          if(fs.statSync(audio).size>20*1024*1024)throw Object.assign(Error('audio_too_large_for_existing_transcriber'),{status:413});
          const response=await fetch('http://127.0.0.1:'+(process.env.PORT||3115)+'/api/pulso/transcribe',{method:'POST',headers:{Authorization:req.headers.authorization,'Content-Type':'audio/ogg','X-Pulso-Response-Format':'verbose_json','Content-Length':String(fs.statSync(audio).size)},body:fs.createReadStream(audio),duplex:'half',signal:AbortSignal.timeout(175000)});
          const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'transcription_unavailable'),{status:response.status});
          const srt=segmentsToSrt(data.segments||[]);if(!srt.trim())throw Object.assign(Error('transcription_has_no_timestamps'),{status:422});
          const transcriptPath=path.join(dir,'transcript.srt');fs.writeFileSync(transcriptPath,srt,{mode:0o600});
          const transcript={path:transcriptPath,name:'transcript.srt',bytes:fs.statSync(transcriptPath).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(transcriptPath)).digest('hex'),mimeType:'application/x-subrip',engine:data.engine,generatedBy:'existing-pulso-transcriber'};
          const next={...meta,transcript,status:'transcribed',updatedAt:stamp()};writeMeta(dir,next);common.send(res,200,publicMeta(next));
        }finally{active=false;}return true;
      }

      if(pathname==='/api/miniapps/autoclip/render'){
        if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
        if(active)throw Object.assign(Error('autoclip_worker_busy'),{status:429});
        const body=await common.jsonBody(req),contextId=common.safeId(body.contextId,'contextId'),projectId=common.safeId(body.projectId,'projectId'),objectId=common.safeId(body.objectId,'objectId'),dir=objectDir(contextId,projectId,objectId),meta=readMeta(dir);
        if(!meta?.source?.path||!meta?.transcript?.path)throw Object.assign(Error('source_and_transcript_required'),{status:409});
        if(!Array.isArray(body.clips)||body.clips.length<1||body.clips.length>12)throw Object.assign(Error('invalid_clip_plan'),{status:400});
        const clips=body.clips.map((clip,index)=>{const start=Number(clip.start),end=Number(clip.end);if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>meta.durationSeconds+.05)throw Object.assign(Error('clip_outside_duration'),{status:400});return {id:'corte_'+String(index+1).padStart(2,'0'),title:String(clip.title||'CORTE '+(index+1)).slice(0,120),start,end,caption:String(clip.caption||'').slice(0,500)};});
        active=true;writeMeta(dir,{...meta,status:'rendering',updatedAt:stamp()});try{
          const request={requestId:'render:'+objectId+':'+meta.revision,contextId,projectId,objectId,expectedRevision:meta.revision,source:{path:meta.source.path,sha256:meta.source.sha256},transcript:{path:meta.transcript.path,sha256:meta.transcript.sha256},plan:{clips,platforms:['original'],subtitles:true,brand_outro:false}};
          const {stdout}=await common.runWithInput('python3',['scripts/autoclip-runtime-worker.py'],JSON.stringify(request),{cwd:path.resolve(__dirname,'..'),env:{...process.env,PULSO_AUTOCLIP_STATE_ROOT:ROOT},timeout:16*60*1000,maxBuffer:8*1024*1024});
          const result=JSON.parse(stdout);if(!result.ok)throw Error(result.error||'autoclip_failed');
          const outputs=await copyOutputs(dir,result),next={...meta,status:'completed',revision:result.revision,updatedAt:stamp(),plan:request.plan,engine:{name:'AutoClip',tag:'v1.6.8',sha:'5695814347d7281cb3b871e23fed05ff68c53e79'},claims:{asr:meta.transcript.generatedBy?'existing_pulso_transcriber':'provided_srt',upstreamAsr:false,editorialSelection:'explicit_plan',llmCalls:0},outputs};
          writeMeta(dir,next);common.send(res,200,publicMeta(next));
        }catch(error){writeMeta(dir,{...meta,status:'render_failed',error:error instanceof Error?error.message:String(error),updatedAt:stamp()});throw error;}finally{active=false;}return true;
      }
      throw Object.assign(Error('route_not_found'),{status:404});
    }catch(error){const failure=common.publicError(error);common.send(res,failure.status,{error:failure.error});return true;}
  };
}
module.exports={createAutoClipApi};
