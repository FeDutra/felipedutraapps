const fs=require('node:fs/promises'),path=require('node:path'),{spawn}=require('node:child_process');
const inflight=new Map();
async function collect(handle,days){const source=await fs.readFile(path.join(__dirname,'trama-insights-reader.cjs'),'utf8');return new Promise((resolve,reject)=>{const child=spawn('docker',['exec','-i','-w','/app','pulso-trama-v1-postiz-1','node','-',handle,String(days)],{stdio:['pipe','pipe','pipe']});let out='';const timer=setTimeout(()=>{child.kill();reject(Error('consulta de desempenho excedeu o tempo'));},120000);child.stdout.on('data',v=>{out+=v;if(out.length>2e6)child.kill();});child.stderr.resume();child.on('error',()=>{clearTimeout(timer);reject(Error('consulta de desempenho indisponível'));});child.on('close',code=>{clearTimeout(timer);try{if(code!==0)throw Error();const v=JSON.parse(out);if(v.account!==handle)throw Error();resolve(v);}catch{reject(Error('não foi possível confirmar desempenho na Meta'));}});child.stdin.end(source);});}
async function performance(profile,days,scope){
 if(!profile||![7,28].includes(days))throw Object.assign(Error('perfil ou período inválido'),{status:400});
 const {createHash}=require('node:crypto'),key=createHash('sha256').update(JSON.stringify([scope,profile.handle,days])).digest('hex'),dir=path.resolve(__dirname,'../.preview-private/performance'),file=path.join(dir,key+'.json');
 let cached;try{cached=JSON.parse(await fs.readFile(file,'utf8'));if(Date.now()-Date.parse(cached.observedAt)<600000)return cached;}catch{}
 if(inflight.has(key))return inflight.get(key);
 const p=(async()=>{try{const result=await collect(profile.handle,days);await fs.mkdir(dir,{recursive:true,mode:0o700});const temp=file+'.tmp';await fs.writeFile(temp,JSON.stringify(result),{mode:0o600});await fs.rename(temp,file);return result;}catch(e){if(cached)return {...cached,stale:true};throw e;}finally{inflight.delete(key);}})();inflight.set(key,p);return p;
}
module.exports={performance};
