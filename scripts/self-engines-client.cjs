// Local authorized operator route. Reads identity/context from official providers;
// never accepts a caller-supplied owner/profile or bypasses a server denial.
const {createClientProfilesApi}=require('./client-profiles-api.cjs');
const {createSelfEngines}=require('./self-engines-engine.cjs');
const {getApps,initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
async function operate(input){
 const app=getApps().find(x=>x.name==='self-care-operator')||initializeApp({projectId:'felipedutraapps'},'self-care-operator');
 const user=await getAuth(app).getUserByEmail('felipemachadodutra@gmail.com');
 if(!user.uid||user.disabled||!user.emailVerified)throw Error('identidade titular não confirmada');
 const context=await createClientProfilesApi().session(input.contextId);
 if(!context||context.archived||(context.profileId||'fe')!=='fe'||!context.ambienteIds?.includes('self'))throw Error('contexto não pertence ao Self pessoal');
 const engine=createSelfEngines();try{return await engine.operate({owner:user.uid,profileId:'fe',contextId:input.contextId},input);}finally{engine.close();}
}
module.exports={operate};
if(require.main===module){let raw='';process.stdin.on('data',data=>{raw+=data;if(Buffer.byteLength(raw)>2000000)process.exitCode=1;});process.stdin.on('end',async()=>{try{if(process.exitCode)throw Error('pedido acima do limite');const result=await operate(JSON.parse(raw));process.stdout.write(JSON.stringify(result)+'\n');}catch(e){process.stderr.write(e.message+'\n');process.exitCode=1;}});}
