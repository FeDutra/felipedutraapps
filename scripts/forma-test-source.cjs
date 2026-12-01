// Exact isolated canary only. Included solely by the private preview launcher.
const {api,CANARY}=require('./opendesign-execute.cjs');
const {projectVersion}=require('./opendesign-binding.cjs');
const CONTEXT='sistema_forma-teste-integral';
async function canaryCatalog(read=api){
 const root='/api/projects/'+CANARY.runtimeProject+'/files';
 const files=JSON.parse(await read(root)).files;
 const html=await read(root+'/index.html');
 const version=projectVersion(files);
 const after=JSON.parse(await read(root)).files;
 if(projectVersion(after)!==version)throw Error('revision_conflict');
 const scope={workspaceId:CANARY.workspaceId,projectId:CANARY.projectId};
 const engine={id:'open-design',location:'vps',projectId:CANARY.runtimeProject};
 const page={...scope,artifactId:CANARY.artifactId,version,pageId:'index',title:'teste integral',kind:'page',url:'',html,skillRef:'opendesign-backstage',engine};
 const versions=JSON.parse(await read(root+'/index.html/versions?bootstrap=0')).versions;
 return {schemaVersion:1,contextId:CONTEXT,scope,projects:[{...scope,artifactId:CANARY.artifactId,title:'laboratório FORMA',subtitle:'teste isolado',source:'projeto de laboratório; sem dados de cliente',version,skillRef:'opendesign-backstage',pages:[page]}],versions};
}
async function handle(request,response,pathname){
 if(!['/forma-test-source','/forma-test-source/'].includes(pathname))return false;
 const send=(status,body)=>{response.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});response.end(JSON.stringify(body));};
 if(request.method!=='GET'||new URL(request.url,'http://private.local').search){send(405,{error:'read_only_exact_source'});return true;}
 try{send(200,await canaryCatalog());}catch{send(503,{error:'source_unavailable'});}return true;
}
module.exports={handle,canaryCatalog,CONTEXT};
