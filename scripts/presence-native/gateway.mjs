import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadConfig} from '/usr/lib/node_modules/openclaw/dist/index.js';
const dist='/usr/lib/node_modules/openclaw/dist';
async function exported(prefix,name){
 for(const f of (await fs.readdir(dist)).sort()){
  if(!prefix.test(f)||!f.endsWith('.mjs'))continue;
  if(!(await fs.readFile(`${dist}/${f}`,'utf8')).includes(name))continue;
  const mod=await import(pathToFileURL(`${dist}/${f}`));
  const value=mod[name]||Object.values(mod).find(v=>v?.name===name);
  if(value)return value;
 }
 throw Error('gateway_runtime_missing');
}
export async function connectGateway(onEvent=()=>{}){
 const [Client,bootstrapper]=await Promise.all([exported(/^client-(?!bootstrap-|info-|start-)/,'GatewayClient'),exported(/^client-bootstrap-/,'resolveGatewayClientBootstrap')]);
 const b=await bootstrapper({config:loadConfig(),explicitAuth:{},env:process.env});
 let resolve,reject;
 const ready=new Promise((a,z)=>{resolve=a;reject=z});
 const client=new Client({url:b.url,token:b.auth?.token,password:b.auth?.password,clientName:'cli',clientDisplayName:'PULSO Presence Lab',clientVersion:'lab-v1',mode:'cli',onHelloOk:resolve,onConnectError:reject,onEvent});
 client.start();
 try{await Promise.race([ready,new Promise((_,r)=>{const t=setTimeout(()=>r(Error('gateway_connect_timeout')),12000);t.unref()})]);}catch(e){client.stop();throw e;}
 return client;
}
