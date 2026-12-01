// Private development pilot only. Never copy this media into public/ or Hosting exports.
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const ROOT='/root/.openclaw/workspace/projects/pulso-business/ritmo-private-tests/zigao';
const PREFIX='/api/miniapps/ritmo/test/zigao';
const NAMES=['IM_Q07_piloto_v01.mp4','IM_Q08_piloto_v01.mp4','IM_Q09_piloto_v01.mp4','IM_Q10_piloto_v01.mp4','mix_final.wav','trilha_editada.wav','ZIGAO_Influencia_Migratoria_Piloto_4_Cenas_v01.mp4','zigao-teste.fcproj'];
function fileInfo(name){const data=fs.readFileSync(path.join(ROOT,name));return {name,size:data.length,hash:crypto.createHash('sha256').update(data).digest('hex'),url:PREFIX+'/'+name,type:name.endsWith('.mp4')?'video/mp4':name.endsWith('.wav')?'audio/wav':'application/json'};}
function handle(request,response,pathname){
 if(pathname!==PREFIX&&!pathname.startsWith(PREFIX+'/'))return false;
 const fail=(status,error)=>{response.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});response.end(JSON.stringify({error}));return true;};
 if(!['GET','HEAD'].includes(request.method))return fail(405,'read_only');
 if(new URL(request.url,'http://private.local').search)return fail(400,'unsupported_query');
 try{
  if(pathname===PREFIX){const manifest={id:'zigao-piloto-4-cenas-v1',name:'zigão · piloto 4 cenas · cópia de teste',private:true,contextId:'pulso_business',project:fileInfo('zigao-teste.fcproj'),media:NAMES.filter(n=>!n.endsWith('.fcproj')).map(fileInfo)};response.writeHead(200,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});response.end(request.method==='HEAD'?undefined:JSON.stringify(manifest));return true;}
  const name=pathname.slice(PREFIX.length+1);if(!NAMES.includes(name))return fail(404,'not_in_pilot');
  const info=fileInfo(name);response.writeHead(200,{'content-type':info.type,'content-length':info.size,'cache-control':'no-store','x-content-type-options':'nosniff'});if(request.method==='HEAD')response.end();else fs.createReadStream(path.join(ROOT,name)).pipe(response);return true;
 }catch{return fail(503,'pilot_unavailable');}
}
module.exports={handle};
