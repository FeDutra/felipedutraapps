// Owner pilot boundary. Membership comes from canonical records, never request prose.
const {Readable}=require('node:stream');
function createClientProfileBoundary({profiles,session}){
 return async(req,res,pathname)=>{
  const id=req.headers['x-pulso-client-profile']||'fe';
  if(id==='fe')return req;
  const send=(status,error)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error,code:'profile_scope_required'}));return null;};
  try{
   await profiles.verify(req);const profile=await profiles.get(id);if(profile.kind!=='client')throw Error('perfil inválido');
   // Audio and uploads remain opaque streams. Their adapters own MIME/size parsing.
   if(pathname==='/api/pulso/transcribe'){req.pulsoClientProfile=profile;return req;}
   const scoped=['/api/pulso/verbo-documents','/api/pulso/eixo','/api/pulso/trama','/api/pulso/presence/knowledge','/api/miniapps/studio-native','/api/miniapps/studio-library','/api/miniapps/forma-web','/api/pulso/vinculo/chatbotx'];
   const miniapp=/^\/api\/miniapps\/(autoclip|corvo|meetily)(?:\/|$)/.test(pathname);
   const safe=scoped.includes(pathname)||miniapp;
   // A legacy globally curated catalogue is not the client's library.
   if(pathname==='/api/miniapps/forma'){
    res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({items:[],projects:[],notice:'nenhuma fonte vinculada a este perfil'}));return null;
   }
   const boundCrm=pathname==='/api/pulso/vinculo/crm'&&profile.id==='bruno';
   if(!safe&&!boundCrm)return send(409,'associe a conta ou fonte deste negócio na configuração do perfil · nenhuma conta pessoal foi herdada');
   const upload=/^\/api\/miniapps\/(autoclip|meetily)\/upload\/(source|transcript|export|audio)$/.test(pathname);
   let input={},raw=null;
   if(req.method==='POST'&&!upload){const parts=[];let size=0;for await(const b of req){size+=b.length;if(size>48*1024*1024)throw Error('pedido acima do limite');parts.push(b);}raw=Buffer.concat(parts);input=JSON.parse(raw.toString()||'{}');}
   const url=new URL(req.url,'http://private');
   const fileContext=pathname.match(/^\/api\/miniapps\/(?:autoclip|corvo)\/files\/([^/]+)\//)?.[1];
   const candidates=[input.contextId,url.searchParams.get('contextId'),req.headers['x-pulso-context-id'],fileContext&&decodeURIComponent(fileContext)].filter(Boolean);
   if(candidates.some(value=>typeof value!=='string'||value!==candidates[0]))return send(403,'contextos divergentes no pedido');
   const contextId=candidates[0];
   if(boundCrm&&input.workspace!=='bruno')return send(403,'o CRM não pertence a este perfil');
   if(contextId){const s=await session(contextId);if(!s||s.archived||s.profileId!==profile.id)return send(403,'o contexto não pertence a este perfil');}
   const capabilityStatus=req.method==='GET'&&/^\/api\/miniapps\/(autoclip|corvo|meetily)\/status$/.test(pathname)&&!url.searchParams.has('objectId');
   // Corvo setup is a simulation-only preference stored separately by profile.
   const simulationSetup=pathname==='/api/miniapps/corvo/setup'&&req.method==='POST';
   if(!contextId&&!capabilityStatus&&!simulationSetup)return send(403,'informe o contexto deste perfil');
   if(raw===null){req.pulsoClientProfile=profile;return req;}
   const next=Readable.from(raw.length?[raw]:[]);Object.assign(next,{url:req.url,method:req.method,headers:req.headers,socket:req.socket,pulsoClientProfile:profile});return next;
  }catch(e){return send(e.status||409,/Firebase|token|credential/i.test(e.message)?'sessão não confirmada':e.message);}
 };
}
module.exports={createClientProfileBoundary};
