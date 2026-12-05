// Read-only connection discovery. A provider catalog is NOT a connected account.
// Account credentials stay in ChatbotX; publication remains with the existing engine.
const LABELS={instagram:'instagram',instagramFacebook:'instagram via facebook',messenger:'messenger',whatsapp:'whatsapp',telegram:'telegram',tiktok:'tiktok',threads:'threads',webchat:'chat no site',api:'api',line:'line',smtp:'e-mail smtp',zalo:'zalo',zaloPersonal:'zalo pessoal'};
const ORDER=['instagram','instagramFacebook','messenger','whatsapp','telegram','tiktok','threads','webchat','api','line','smtp','zalo','zaloPersonal'];
const fail=(message,status=502)=>{throw Object.assign(Error(message),{status});};
function createConnectionCatalog({api}){
 async function execute(b,x){
  if(x.action!=='connectionCatalog')fail('ação de conexão indisponível',405);
  const catalog=await api(b,'connection-providers?kind=channel');
  if(!Array.isArray(catalog.data))fail('catálogo de canais não reconhecido');
  const connections=[];let page=1,pageCount=1;
  do{const r=await api(b,'connections?kind=channel&perPage=50&page='+page);if(!Array.isArray(r.data)||!Number.isInteger(r.pageCount)||r.pageCount<0||r.pageCount>100)fail('resposta de conexões incompleta');pageCount=r.pageCount;connections.push(...r.data);page++;}while(page<=pageCount);
  const providers=catalog.data.filter(p=>p.kind==='channel'&&Object.hasOwn(LABELS,p.provider)).map(p=>{
   const accounts=connections.filter(c=>c.kind==='channel'&&c.provider===p.provider).map(c=>({id:String(c.id),name:String(c.displayName||''),status:String(c.status),statusReason:c.statusReason?String(c.statusReason):null}));
   // Omit arbitrary upstream error/auth/config values, not just known secret keys.
   const ready=accounts.some(c=>c.status==='connected');
   let state=ready?'connected':accounts.length?'attention':p.unavailableReason==='credentialMissing'?'credential_required':p.unavailableReason==='notImplemented'?'engine_path_required':p.unavailableReason==='hiddenForTenant'?'unavailable':p.unavailableReason==='alreadyConnected'?'attention':p.strategy?.startsWith('oauth_')?'authorization_required':p.strategy==='token'||p.strategy==='api_key'?'credential_required':'setup_required';
   const requirements=[];
   if(!ready){
    if(state==='credential_required')requirements.push(p.strategy?.startsWith('oauth_')?'configurar o aplicativo do provedor no motor':'conectar a credencial do canal pelo cofre');
    if(state==='engine_path_required')requirements.push('integrar a rota específica deste canal; a API genérica ainda não conclui a conexão');
    if(p.strategy?.startsWith('oauth_'))requirements.push('registrar e verificar o retorno HTTPS e os webhooks','autorizar a conta e confirmar a identidade devolvida');
    if(state==='setup_required')requirements.push('definir o destino e a configuração deste canal');
    if(state==='attention')requirements.push('revisar o estado da conta existente sem criar uma duplicata');
    if(state==='unavailable')requirements.push('verificar a disponibilidade deste canal no workspace');
   }
   return {provider:p.provider,label:LABELS[p.provider],strategy:p.strategy,availableInEngine:p.available===true,state,accounts,requirements};
  }).sort((a,b)=>ORDER.indexOf(a.provider)-ORDER.indexOf(b.provider));
  return {contextId:b.contextId,workspaceId:b.workspaceId,source:'ChatbotX Community',checkedAt:new Date().toISOString(),providers,connectedAccounts:providers.reduce((n,p)=>n+p.accounts.filter(c=>c.status==='connected').length,0),externalMutation:false};
 }
 return {execute};
}
module.exports={createConnectionCatalog};
