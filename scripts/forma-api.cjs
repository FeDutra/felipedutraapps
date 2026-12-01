// Private, read-only FORMA catalogue. Scope is the authorized pilot, not daemon-wide discovery.
const {api} = require('./opendesign-execute.cjs');
const {PAGE_IDS,SCOPE,RUNTIME_PROJECT,projectVersion} = require('./opendesign-binding.cjs');
const {ROOT:PREVIEW_ROOT} = require('./opendesign-preview.cjs');
const ROOT='/api/miniapps/forma';
const ENGINE={id:'open-design',location:'vps',projectId:RUNTIME_PROJECT};
const LABELS=['Abertura','Conceito','Lugar','Linguagem','Estudo','Execução','Escopo','Investimento','Sequência'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function createFormaApi(read=api){
 return async(request,response,pathname)=>{
  if(pathname!==ROOT&&!pathname.startsWith(ROOT+'/')) return false;
  const send=(status,body)=>{response.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});response.end(JSON.stringify(body));};
  if(request.method!=='GET'){send(405,{error:'read_only_catalog'});return true;}
  const url=new URL(request.url,'http://private.local');
  if(url.search){send(400,{error:'unsupported_query'});return true;}
  const suffix=pathname.slice(ROOT.length);
  const history=suffix.match(/^\/pages\/([a-z]+)\/versions(?:\/([a-f0-9-]+))?$/i);
  if(suffix && (!history||!PAGE_IDS.includes(history[1])||(history[2]&&!uuid.test(history[2])))){send(404,{error:'not_in_project'});return true;}
  const files='/api/projects/'+RUNTIME_PROJECT+'/files';
  try{
   if(!suffix){
    const inventory=JSON.parse(await read(files)).files;
    if(![...PAGE_IDS.map(p=>p+'.html'),'styles.css'].every(n=>inventory.some(f=>f.name===n)))throw Error('incomplete_project');
    const version=projectVersion(inventory);
    send(200,{schemaVersion:1,contextId:'pulso_business',scope:SCOPE,projects:[{...SCOPE,artifactId:SCOPE.projectId,title:'MENA × Livva',subtitle:'Tatuapé · proposta v02',source:'Projeto derivado de laboratório · originais preservados',engine:ENGINE,skillRef:'opendesign-backstage',version,pages:PAGE_IDS.map((pageId,i)=>({...SCOPE,artifactId:SCOPE.projectId,version,pageId,title:LABELS[i],kind:'page',skillRef:'opendesign-backstage',engine:ENGINE,url:PREVIEW_ROOT+'/'+pageId+'/'+version})),updatedAt:Math.max(...inventory.map(f=>Number(f.mtime)||0))}],capabilities:{catalog:true,history:true,request:'conversation-contract',agentCanaryVerified:true,uiExecutionVerified:false,models:false}});
   }else{
    const pageId=history[1];
    if(!history[2]){
     // bootstrap=0 is essential: upstream GET can otherwise manufacture a baseline version.
     const data=JSON.parse(await read(files+'/'+pageId+'.html/versions?bootstrap=0'));
     send(200,{scope:SCOPE,pageId,versions:data.versions.map(v=>({id:v.id,number:v.version,label:v.label,createdAt:v.createdAt,source:v.source})).sort((a,b)=>b.number-a.number)});
    }else{
     const data=JSON.parse(await read(files+'/'+pageId+'.html/versions/'+history[2]));
     if(typeof data.content!=='string'||data.version?.id!==history[2])throw Error('invalid_version');
     const css=await read(files+'/styles.css');
     send(200,{schemaVersion:1,scope:SCOPE,readOnly:true,pages:[{...SCOPE,artifactId:SCOPE.projectId,pageId,version:'history:'+history[2],kind:'page',skillRef:'opendesign-backstage',url:'',html:'<style>'+css+'</style>'+data.content}],notice:'HTML histórico com a folha de estilos atual. Consulta somente; nenhuma restauração aplicada.'});
    }
   }
  }catch(error){console.error('[FORMA_SOURCE_ERROR]',error?.message);send(503,{error:'forma_source_unavailable',message:'Não foi possível consultar o motor. O trabalho foi preservado.'});}
  return true;
 };
}
module.exports={createFormaApi,ROOT};
