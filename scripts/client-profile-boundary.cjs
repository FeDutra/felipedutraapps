// Owner pilot boundary. Membership comes from canonical records, never request prose.
const {Readable}=require('node:stream');
function createClientProfileBoundary({profiles,session}){
 return async(req,res,pathname)=>{
  const id=req.headers['x-pulso-client-profile']||'fe';
  const send=(status,error)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error,code:'profile_scope_required'}));return null;};
  try{
   const initialAccess=await profiles.authorize(req,id,'profile:read');
   if(id==='fe'){req.pulsoAccess=initialAccess;return req;}
   const profile=await profiles.get(id);if(!['client','personal'].includes(profile.kind))throw Error('perfil inválido');
   const personal=profile.kind==='personal';
   const member=!personal&&initialAccess.role!=='owner';
   const ownConnections=['/api/pulso/mail-connections','/api/pulso/vinculo/mail','/api/pulso/personal-whatsapp'];
   if(personal&&ownConnections.includes(pathname)){req.pulsoClientProfile=profile;req.pulsoAccess=initialAccess;return req;}
   // Audio and uploads remain opaque streams. Their adapters own MIME/size parsing.
   if(pathname==='/api/pulso/transcribe'){
    if(member)return send(403,'transcrição aguarda isolamento do runtime deste perfil');
    req.pulsoClientProfile=profile;req.pulsoAccess=initialAccess;return req;
   }
   const scoped=['/api/pulso/verbo-documents','/api/pulso/eixo','/api/pulso/trama','/api/pulso/presence/knowledge','/api/miniapps/studio-native','/api/miniapps/studio-library','/api/miniapps/forma-web','/api/pulso/vinculo/chatbotx'];
   const miniapp=/^\/api\/miniapps\/(autoclip|corvo|meetily)(?:\/|$)/.test(pathname);
   const safe=scoped.includes(pathname)||miniapp;
   if(member&&pathname!=='/api/pulso/verbo-documents')return send(403,'esta capacidade ainda não foi isolada para acesso de equipe');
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
   if(contextId){const s=await session(contextId,profile);if(!s||s.archived||(!personal&&s.profileId!==profile.id)||(personal&&s.profileId!==profile.id&&!(s.profileId==='fe'&&s.sharedWithPersonalNati===true))||(member&&s.sharedWithMembers!==true))return send(403,'o contexto não pertence ao recorte compartilhado deste perfil');}
   const capabilityStatus=req.method==='GET'&&/^\/api\/miniapps\/(autoclip|corvo|meetily)\/status$/.test(pathname)&&!url.searchParams.has('objectId');
   // Corvo setup is a simulation-only preference stored separately by profile.
   const simulationSetup=pathname==='/api/miniapps/corvo/setup'&&req.method==='POST';
   if(!contextId&&!capabilityStatus&&!simulationSetup)return send(403,'informe o contexto deste perfil');
   if(member&&pathname==='/api/pulso/verbo-documents'){
    if(!['readShared','read','saveDocument'].includes(input.action))return send(403,'ação não disponível para membros');
    if(contextId!==`client_${profile.id}_team`)return send(403,'o acervo da equipe exige seu contexto canônico próprio');
   }
   const readActions=new Set(['read','readShared','get','getTask','getReminder','history','list','status']);
   const capability=req.method==='GET'||readActions.has(input.action)?'content:read':'content:write';
   let access=await profiles.authorize(req,id,capability);
   if(personal&&contextId&&profiles.resolveStorageAccess)access=await profiles.resolveStorageAccess(access,await session(contextId,profile));
   if(raw===null){req.pulsoClientProfile=profile;req.pulsoAccess=access;return req;}
   const next=Readable.from(raw.length?[raw]:[]);Object.assign(next,{url:req.url,method:req.method,headers:req.headers,socket:req.socket,pulsoClientProfile:profile,pulsoAccess:access,pulsoVerifiedUser:req.pulsoVerifiedUser});return next;
  }catch(e){return send(e.status||409,/Firebase|token|credential/i.test(e.message)?'sessão não confirmada':e.message);}
 };
}
module.exports={createClientProfileBoundary};
