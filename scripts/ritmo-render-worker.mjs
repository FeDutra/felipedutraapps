#!/usr/bin/env node
// One-shot native FilmCraft export. No listener, shell interpolation, arbitrary URLs or provider calls.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export const HASH=/^[a-f0-9]{64}$/, UUID=/^[a-f0-9-]{36}$/;
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const MAX=512*1024*1024;
export function validateManifest(m,t){
 if(m?.schema!=='pulso.ritmo.render.v1'||!UUID.test(m.projectId)||!HASH.test(m.revision)||!m.ownerId||!m.contextId||/[\\/\x00-\x1f]/.test(m.contextId))throw Error('invalid render manifest');
 for(const k of ['ownerId','contextId','projectId','revision'])if(m[k]!==t[k])throw Error('render scope mismatch: '+k);
 if(!Array.isArray(m.media)||m.media.length>256||m.project?.sha256!==m.revision)throw Error('invalid pinned revision');
 const prefix=`pulso/chats/${m.contextId}/attachments/${encodeURIComponent(m.ownerId)}_ritmo_${m.projectId}_${m.revision}_`;
 let total=0;const names=new Set();
 for(const [i,f]of [m.project,...m.media].entries()){
  if(!f||!HASH.test(f.sha256)||!Number.isSafeInteger(f.bytes)||f.bytes<=0||!Array.isArray(f.parts)||!f.parts.length||f.parts.length>64)throw Error('invalid file');
  if(i>0&&(!/\.(mp4|mov|webm|mkv|wav|mp3|m4a|aac|ogg|flac|png|jpe?g|webp)$/i.test(f.name)||/[\\/\x00-\x1f]/.test(f.name)||f.name.length>199||names.has(f.name)))throw Error('invalid media name');
  names.add(f.name);let bytes=0;
  for(const p of f.parts){if(!HASH.test(p.sha256)||p.ref!==prefix+p.sha256||!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>8*1024*1024)throw Error('invalid storage chunk');bytes+=p.bytes;}
  if(bytes!==f.bytes)throw Error('inconsistent file size');total+=bytes;
 }
 if(total>MAX||m.project.bytes>32*1024*1024)throw Error('render package exceeds limit');
 return prefix;
}
export function relinkProject(bytes,m,mediaDir){
 const d=JSON.parse(bytes);if(d.format!=='filmcraft.project'||d.schema_version!==17||!d.project?.items)throw Error('unsupported native project');
 const names=new Set(m.media.map(f=>f.name));
 for(const i of Object.values(d.project.items)){
  const file=i.kind?.Media?.media?.File;
  if(file){const name=String(file.path).split(/[\\/]/).pop();if(!names.has(name))throw Error('missing referenced media: '+name);file.path=path.join(mediaDir,name);}
 }
 const active=d.project.items[String(d.view?.active_sequence)];
 if(!active?.kind?.Sequence)throw Error('active sequence absent');
 const s=active.kind.Sequence,settings=s.settings,rate=settings?.frame_rate;
 if(!Number.isInteger(settings?.width)||!Number.isInteger(settings?.height)||settings.width<16||settings.height<16||settings.width>3840||settings.height>3840||!rate||!(rate.num>0&&rate.den>0&&rate.num/rate.den<=60))throw Error('sequence exceeds render limits');
 let ticks=0;
 for(const t of [...s.video_tracks,...s.audio_tracks])for(const c of t.items){if(![c.start,c.duration,c.source_in].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('invalid time');ticks=Math.max(ticks,c.start+c.duration);}
 if(ticks<=0||ticks/254016000000>600)throw Error('empty or over 10 minute sequence');
 return {document:d,seconds:ticks/254016000000};
}
function run(cmd,args,{timeout=1200000,cwd}={}){return new Promise((resolve,reject)=>{
 const child=spawn(cmd,args,{cwd,env:{...process.env,RAYON_NUM_THREADS:'2',TOKIO_WORKER_THREADS:'2'},stdio:['ignore','pipe','pipe']});let stdout='',stderr='';
 child.stdout.on('data',b=>{stdout=(stdout+b).slice(-512000);});child.stderr.on('data',b=>{stderr=(stderr+b).slice(-32000);});
 const timer=setTimeout(()=>child.kill('SIGKILL'),timeout);child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('close',code=>{clearTimeout(timer);if(code!==0)reject(Error('process failed '+cmd+' code '+code+': '+stderr.slice(-3000)));else resolve({stdout,stderr});});
 });}
export async function renderPackage(m,target,{root,binary,readPart}){
 validateManifest(m,target);
 await fs.mkdir(root,{recursive:true,mode:0o700});
 const job=path.join(root,digest(JSON.stringify([m.ownerId,m.contextId,m.projectId,m.revision])));await fs.mkdir(job,{recursive:true,mode:0o700});
 const receiptPath=path.join(job,'receipt.json'),output=path.join(job,'video.mp4');
 const slotPath=path.join(root,'render.slot'),slot=await fs.open(slotPath,'wx',0o600).catch(()=>{throw Error('CPU renderer busy; inspect the active render before retry');});
 await slot.writeFile(JSON.stringify({pid:process.pid,job,startedAt:new Date().toISOString()}));
 let lock;try{lock=await fs.open(path.join(job,'render.lock'),'wx',0o600);}catch(e){await slot.close();await fs.unlink(slotPath);throw Error('render already running; inspect job before retry');}
 try{
  try{const old=JSON.parse(await fs.readFile(receiptPath,'utf8'));if(old.state==='succeeded'){if(digest(await fs.readFile(output))!==old.sha256)throw Error('saved render hash mismatch');return old;}}catch(e){if(e.code!=='ENOENT')throw e;}
  await fs.writeFile(receiptPath,JSON.stringify({state:'running',target,startedAt:new Date().toISOString()}));
  const mediaDir=path.join(job,'media');await fs.mkdir(mediaDir,{recursive:true,mode:0o700});
  async function collect(f){const buffers=[];for(const p of f.parts){const b=await readPart(p);if(b.length!==p.bytes||digest(b)!==p.sha256)throw Error('storage chunk integrity failure');buffers.push(b);}const b=Buffer.concat(buffers);if(b.length!==f.bytes||digest(b)!==f.sha256)throw Error('file integrity failure');return b;}
  const original=await collect(m.project);
  for(const f of m.media)await fs.writeFile(path.join(mediaDir,f.name),await collect(f),{mode:0o600});
  const {document,seconds}=relinkProject(original,m,mediaDir);
  const native=path.join(job,'render.fcproj');await fs.writeFile(path.join(job,'source.fcproj'),original,{mode:0o600});await fs.writeFile(native,JSON.stringify(document),{mode:0o600});
  const start=Date.now();const result=await run(binary,['--project',native,'export',output,'--format','h264','--gpu-rendering','off']);
  await fs.writeFile(path.join(job,'native-export.log'),result.stdout+'\n'+result.stderr);
  const nativeResult=JSON.parse(result.stdout);
  if(nativeResult.offlineMedia?.length||!nativeResult.result?.frames)throw Error('native export incomplete/offline');
  const probe=JSON.parse((await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',output],{timeout:30000})).stdout);
  const v=probe.streams.find(s=>s.codec_type==='video');
  if(!v||v.codec_name!=='h264'||Math.abs(Number(probe.format.duration)-seconds)>.15||v.width!==document.project.items[String(document.view.active_sequence)].kind.Sequence.settings.width||v.height!==document.project.items[String(document.view.active_sequence)].kind.Sequence.settings.height)throw Error('render probe mismatch');
  await run('ffmpeg',['-v','error','-xerror','-threads','2','-i',output,'-f','null','-'],{timeout:1200000});
  if(digest(await fs.readFile(path.join(job,'source.fcproj')))!==m.revision)throw Error('source changed');
  const receipt={schema:'pulso.ritmo.render-receipt.v1',state:'succeeded',target,engine:'filmcraft',engineVersion:'0.20.1',gpu:false,output,sha256:digest(await fs.readFile(output)),bytes:(await fs.stat(output)).size,seconds:Number(probe.format.duration),elapsedSeconds:(Date.now()-start)/1000,width:v.width,height:v.height,audio:probe.streams.filter(s=>s.codec_type==='audio').map(s=>s.codec_name),decodeVerified:true,sourcePreserved:true,completedAt:new Date().toISOString()};
  await fs.writeFile(receiptPath,JSON.stringify(receipt,null,2));return receipt;
 }catch(e){await fs.writeFile(receiptPath,JSON.stringify({state:'failed',target,error:e.message,at:new Date().toISOString()}));throw e;}
 finally{await lock.close();await fs.unlink(path.join(job,'render.lock'));await slot.close();await fs.unlink(slotPath);}
}
async function main(){
 const a=process.argv.slice(2),arg=k=>{const i=a.indexOf(k);return i<0?undefined:a[i+1];};
 const target={ownerId:arg('--owner'),contextId:arg('--context'),projectId:arg('--project'),revision:arg('--revision')};
 if(Object.values(target).some(v=>!v))throw Error('require --owner --context --project --revision plus --storage-ref');
 const manifestRef=arg('--storage-ref');
 const prefix=`pulso/chats/${target.contextId}/attachments/${encodeURIComponent(target.ownerId)}_ritmo_${target.projectId}_${target.revision}_`;
 if(!manifestRef||manifestRef!==prefix+'manifest.json'||/[\\/\x00-\x1f]/.test(target.contextId))throw Error('invalid manifest reference');
 const {Storage}=await import('@google-cloud/storage');
 const bucket=new Storage({keyFilename:process.env.GOOGLE_APPLICATION_CREDENTIALS||'/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json',projectId:'felipedutraapps'}).bucket('felipedutraapps.firebasestorage.app');
 const read=async(ref,max)=>{const f=bucket.file(ref),[meta]=await f.getMetadata();if(Number(meta.size)>max)throw Error('storage object exceeds limit');const [b]=await f.download({validation:'crc32c'});if(b.length>max)throw Error('download exceeds limit');return b;};
 const m=JSON.parse(await read(manifestRef,1024*1024));validateManifest(m,target);
 const binary=process.env.RITMO_FILMCRAFT_CLI||'/root/.openclaw/workspace/labs/ritmo-filmcraft-0.20.1/engine/filmcraft-0.20.1-linux-x86_64/bin/filmcraft-cli';
 const version=await run(binary,['--version']);if(version.stdout.trim()!=='filmcraft-cli 0.20.1')throw Error('unverified engine version');
 const root=arg('--root')||'/root/.openclaw/workspace/reports/ritmo-renders';
 const available=await fs.statfs(root).catch(()=>fs.statfs(os.tmpdir()));if(available.bavail*available.bsize<2*1024**3)throw Error('less than 2 GiB free');
 const result=await renderPackage(m,target,{root,binary,readPart:p=>read(p.ref,p.bytes)});console.log(JSON.stringify(result,null,2));console.log('MEDIA:'+result.output);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1]))main().catch(e=>{console.error(e.message);process.exitCode=1;});
