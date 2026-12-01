// PULSO adapts the official Open Design API; it never reads the engine database.
const http = require('node:http');
const {PAGE_IDS,SCOPE,RUNTIME_PROJECT,projectVersion} = require('./opendesign-binding.cjs');
const ROOT = '/api/miniapps/preview/mena-livva-v02';
const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
function readApi(path) {
  return new Promise((resolve,reject) => {
    const request = http.get('http://127.0.0.1:7456'+path, response => {
      let size=0;const chunks=[];
      response.on('data',chunk=>{size+=chunk.length;if(size>8_000_000) return request.destroy(new Error('engine_payload_limit'));chunks.push(chunk)});
      response.on('end',()=>response.statusCode===200 ? resolve(Buffer.concat(chunks).toString('utf8')) : reject(new Error('engine_http_'+response.statusCode)));
      response.on('error',reject);
    });
    request.setTimeout(8000,()=>request.destroy(new Error('engine_timeout')));
    request.on('error',reject);
  });
}
function createOpenDesignPreview(read=readApi) {
  return async (request,response,pathname) => {
    const health=pathname==='/api/miniapps/opendesign/health';
    if (!health && pathname!==ROOT && !pathname.startsWith(ROOT+'/')) return false;
    const send=(status,body,type='application/json; charset=utf-8',headers={})=>{
      response.writeHead(status,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff','x-pulso-engine':'opendesign-vps',...headers});
      response.end(typeof body==='string'?body:JSON.stringify(body));
    };
    if(request.method!=='GET'){send(405,{error:'read_only_preview'});return true;}
    const parts=pathname.startsWith(ROOT+'/')?pathname.slice(ROOT.length+1).split('/'):[];
    const page=parts[0]??null;
    const expectedVersion=parts[1];
    if(parts.length>2 || (expectedVersion!==undefined&&!/^[a-f0-9]{64}$/.test(expectedVersion)) || (page!==null&&!PAGE_IDS.includes(page))){send(404,{error:'page_not_in_project'});return true;}
    try {
      if(health){const h=JSON.parse(await read('/api/health'));send(200,{ok:h.ok===true,engine:'Open Design',location:'vps',daemonVersion:h.version});return true;}
      const inventory=JSON.parse(await read('/api/projects/'+RUNTIME_PROJECT+'/files')).files;
      const expected=[...PAGE_IDS.map(p=>p+'.html'),'styles.css'];
      if(!expected.every(name=>inventory.some(f=>f.name===name))) throw Error('incomplete_project');
      const version=projectVersion(inventory);
      if(expectedVersion && expectedVersion!==version){send(409,'A revisão mudou. Atualize a fonte na FORMA antes de abrir o resultado.','text/plain; charset=utf-8');return true;}
      if(page===null){
        send(200,{schemaVersion:1,scope:SCOPE,engine:{id:'open-design',location:'vps',projectId:RUNTIME_PROJECT},pages:PAGE_IDS.map(pageId=>({...SCOPE,artifactId:SCOPE.projectId,version,pageId,kind:'page',skillRef:'opendesign-backstage',url:ROOT+'/'+pageId})),provenance:{kind:'derived-private-preview',sourceSha256:'70cbd545c7d81113ba7c451bf4dd0fc98bafe887879569b9078b2bb57a7466f2',originalsUnchanged:true}});
      }else{
        const [css,html]=await Promise.all([read('/api/projects/'+RUNTIME_PROJECT+'/files/styles.css'),read('/api/projects/'+RUNTIME_PROJECT+'/files/'+page+'.html')]);
        if(expectedVersion && projectVersion(JSON.parse(await read('/api/projects/'+RUNTIME_PROJECT+'/files')).files)!==expectedVersion){send(409,'A revisão mudou durante a leitura. Atualize a fonte na FORMA.','text/plain; charset=utf-8');return true;}
        send(200,'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+'</style><main>'+html+'</main>','text/html; charset=utf-8',{'content-security-policy':CSP,'x-pulso-version':version});
      }
    }catch{send(503,{error:'opendesign_unavailable',message:'O motor não respondeu. O projeto original foi preservado.'});}
    return true;
  };
}
module.exports={createOpenDesignPreview,PAGE_IDS,RUNTIME_PROJECT,ROOT,projectVersion};
