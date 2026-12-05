'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

const OWNER='felipemachadodutra@gmail.com';
const STATE_ROOT=path.resolve(process.env.PULSO_RUNTIME_STATE_ROOT||'.preview-private','oss-product-v1');

function send(res,status,data,headers={}){
  if(res.headersSent)return;
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers});
  res.end(JSON.stringify(data));
}

async function verifyOwner(req,name='oss-product-api'){
  const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)throw Object.assign(Error('session_required'),{status:401});
  const {initializeApp,getApps}=require('firebase-admin/app');
  const {getAuth}=require('firebase-admin/auth');
  const app=getApps().find(item=>item.name===name)||initializeApp({projectId:'felipedutraapps'},name);
  let user;
  // Candidate runtime has no Admin ADC in its launcher. Signature/audience and
  // owner identity are verified locally; revocation lookup remains owned by the
  // existing authenticated client/runtime boundary.
  try{user=await getAuth(app).verifyIdToken(token);}catch{throw Object.assign(Error('invalid_session'),{status:401});}
  if(user.email!==OWNER||!user.email_verified)throw Object.assign(Error('owner_required'),{status:403});
  return user;
}

function safeId(value,label='identifier'){
  if(typeof value!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/).test(value))throw Object.assign(Error('invalid_'+label),{status:400});
  return value;
}

function safeName(value,extensions){
  const name=path.basename(String(value||'')).normalize('NFC');
  if(!name||name.length>180||name!==String(value)||/[\u0000-\u001f]/.test(name))throw Object.assign(Error('invalid_file_name'),{status:400});
  if(extensions&&!extensions.includes(path.extname(name).toLowerCase()))throw Object.assign(Error('unsupported_file_type'),{status:415});
  return name;
}

async function jsonBody(req,max=256*1024){
  let raw='';
  for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>max)throw Object.assign(Error('request_too_large'),{status:413});}
  try{return JSON.parse(raw||'{}');}catch{throw Object.assign(Error('invalid_json'),{status:400});}
}

function atomicJson(file,value){
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const temporary=file+'.tmp-'+process.pid+'-'+crypto.randomUUID();
  const fd=fs.openSync(temporary,'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(value,null,2));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(temporary,file);
  const directory=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(directory);}finally{fs.closeSync(directory);}
}

async function storeUpload(req,target,{maxBytes,expectedMime}={}){
  const length=Number(req.headers['content-length']||0);
  if(length&&length>maxBytes)throw Object.assign(Error('file_too_large'),{status:413});
  if(expectedMime&&!expectedMime(String(req.headers['content-type']||'').split(';')[0]))throw Object.assign(Error('unsupported_media_type'),{status:415});
  fs.mkdirSync(path.dirname(target),{recursive:true,mode:0o700});
  const temporary=target+'.upload-'+process.pid+'-'+crypto.randomUUID();
  const output=fs.createWriteStream(temporary,{flags:'wx',mode:0o600});
  const hash=crypto.createHash('sha256');let bytes=0;
  try{
    for await(const chunk of req){bytes+=chunk.length;if(bytes>maxBytes)throw Object.assign(Error('file_too_large'),{status:413});hash.update(chunk);if(!output.write(chunk))await new Promise(resolve=>output.once('drain',resolve));}
    if(!bytes)throw Object.assign(Error('empty_file'),{status:400});
    await new Promise((resolve,reject)=>output.end(error=>error?reject(error):resolve()));
    const fd=fs.openSync(temporary,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    fs.renameSync(temporary,target);
    return {path:target,bytes,sha256:hash.digest('hex'),mimeType:String(req.headers['content-type']||'application/octet-stream').split(';')[0]};
  }catch(error){output.destroy();try{fs.unlinkSync(temporary);}catch{}throw error;}
}

function grant(){return crypto.randomBytes(24).toString('base64url');}
function publicError(error){return {status:Number(error?.status)||409,error:error instanceof Error?error.message:String(error)};}
async function runWithInput(command,args,input,{cwd,env=process.env,timeout=120000,maxBuffer=8*1024*1024}={}){
  const {spawn}=require('node:child_process');
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd,env,stdio:['pipe','pipe','pipe'],detached:true});let stdout='',stderr='',settled=false;
    const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value);};
    const append=(kind,chunk)=>{if(Buffer.byteLength(stdout)+Buffer.byteLength(stderr)+chunk.length>maxBuffer){try{process.kill(-child.pid,'SIGKILL');}catch{}finish(Error('worker_output_too_large'));return;}if(kind==='out')stdout+=chunk;else stderr+=chunk;};
    child.stdout.on('data',chunk=>append('out',chunk));child.stderr.on('data',chunk=>append('err',chunk));child.on('error',finish);child.on('close',code=>code===0?finish(null,{stdout,stderr}):finish(Object.assign(Error((stderr||stdout||'worker_failed').slice(-2000)),{code,stdout,stderr})));
    const timer=setTimeout(()=>{try{process.kill(-child.pid,'SIGTERM');}catch{}setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}},3000).unref();finish(Error('worker_timeout'));},timeout);
    child.stdin.end(input);
  });
}

module.exports={OWNER,STATE_ROOT,send,verifyOwner,safeId,safeName,jsonBody,atomicJson,storeUpload,grant,publicError,runWithInput};
