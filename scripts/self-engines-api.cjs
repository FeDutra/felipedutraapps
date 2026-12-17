const {createSelfEngines}=require('./self-engines-engine.cjs');
const OWNER='felipemachadodutra@gmail.com';
function createSelfEnginesApi({engine,session,verify}={}){let active=engine;return async(req,res,pathname)=>{
 if(pathname.replace(/\/$/,'')!=='/api/pulso/self-engines')return false;
 const send=(status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(value));};
 try{
  if(req.method!=='POST')throw Object.assign(Error('método indisponível'),{status:405});const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)throw Object.assign(Error('entre na sua conta'),{status:401});
  const user=req.pulsoVerifiedUser||(verify?await verify(token):await require('./client-profiles-api.cjs').createClientProfilesApi().verify(req)),profileId=req.pulsoClientProfile?.id||req.headers['x-pulso-client-profile']||'fe';
  if(!user?.uid||user.email!==OWNER||user.email_verified!==true||profileId!=='fe')throw Object.assign(Error('cuidado pessoal não disponível para este perfil'),{status:403});
  const chunks=[];let bytes=0;for await(const chunk of req){const data=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);bytes+=data.length;if(bytes>2000000)throw Object.assign(Error('pedido acima do limite'),{status:413});chunks.push(data);}const input=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');if(!input||typeof input!=='object'||Array.isArray(input))throw Object.assign(Error('pedido inválido'),{status:400});
  const context=await session?.(input.contextId,{id:'fe',kind:'owner'});if(!context||context.archived||(context.profileId||'fe')!=='fe'||!context.ambienteIds?.includes('self'))throw Object.assign(Error('o contexto não pertence ao Self pessoal'),{status:403});
  active||=createSelfEngines();send(200,await active.operate({owner:user.uid,profileId:'fe',contextId:input.contextId},input));
 }catch(e){const status=e.status||(e.name==='SyntaxError'?400:503);send(status,{error:e.status?e.message:e.name==='SyntaxError'?'pedido JSON inválido':'a fonte está temporariamente indisponível · tente atualizar sem repetir uma gravação',code:status===503?'self_engine_unavailable':'self_engine_request_failed'});}return true;
};}
module.exports={createSelfEnginesApi};
