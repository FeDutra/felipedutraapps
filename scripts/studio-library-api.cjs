// Private, explicitly curated source catalog. Never scans arbitrary paths from HTTP input.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT='/api/miniapps/studio-library';
const CATALOG=process.env.PULSO_STUDIO_LIBRARY_FILE||'/root/.openclaw/workspace/artifacts/studio-real-20261130/catalog.json';
function catalog(){return JSON.parse(fs.readFileSync(CATALOG,'utf8'));}
function scopedItems(c,owner,context){
 if(c.owner!==owner)return null;
 if(c.contexts.includes(context))return c.items;
 const ids=c.contextItems?.[context];
 return Array.isArray(ids)?c.items.filter(p=>ids.includes(p.id)):null;
}
function sourceProject(owner,context,id){return scopedItems(catalog(),owner,context)?.find(p=>p.engineProjectId===id);}
function publicItem({root,files,...item}){return {...item,files:files.map(({name,bytes,sha256,mime})=>({name,bytes,sha256,mime}))};}
function createStudioLibraryApi({verify,clock=Date.now}={}){let verifier=verify;const grants=new Map();return async(req,res,pathname)=>{
 if(pathname!==ROOT&&!pathname.startsWith(ROOT+'/files/'))return false;
 const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
 try{
  const c=catalog(),url=new URL(req.url,'http://private');let owner,context,grant,accessKey;
  const fileRequest=pathname.startsWith(ROOT+'/files/');
  if(!['GET','HEAD'].includes(req.method)){send(405,{error:'somente leitura'});return true;}
  const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];
  const verifyOwner=async()=>{if(!verifier){const{initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const a=getApps().find(a=>a.name==='studio-library')||initializeApp({projectId:'felipedutraapps'},'studio-library');verifier=async t=>(await getAuth(a).verifyIdToken(t)).uid;}return verifier(token);};
  if(fileRequest){
   const key=url.searchParams.get('access')||(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('pulso_studio_read='))?.split('=')[1];
   accessKey=key;grant=grants.get(key);
   if(!grant||grant.until<=clock()){if(key)grants.delete(key);send(401,{error:'autorização de leitura ausente ou expirada'});return true;}
   owner=grant.owner;context=grant.context;
   if(token&&await verifyOwner()!==owner){send(403,{error:'autorização pertence a outra conta'});return true;}
   const profile=req.headers['x-pulso-client-profile'];
   const contexts=[url.searchParams.get('contextId'),req.headers['x-pulso-context-id']].filter(Boolean);
   if((profile&&profile!==grant.profileId)||contexts.some(value=>value!==context)){send(403,{error:'autorização fora do perfil ou contexto'});return true;}
  }else{
   if(!token){send(401,{error:'sessão necessária'});return true;}
   const verifiedOwner=await verifyOwner();owner=req.pulsoAccess?.dataOwnerUid||verifiedOwner;context=url.searchParams.get('contextId');
  }
  const items=scopedItems(c,owner,context);if(!items&&req.pulsoClientProfile?.kind==='personal'&&pathname===ROOT){send(200,{items:[],notice:'nenhuma fonte foi vinculada a este contexto pessoal'});return true;}if(!items){send(403,{error:'acervo não vinculado a este contexto'});return true;}
  const fingerprint=item=>crypto.createHash('sha256').update(JSON.stringify([item.id,item.root,item.files])).digest('hex');
  if(pathname===ROOT){
   for(const[k,v]of grants)if(v.until<=clock())grants.delete(k);
   const cookies=[],profileId=req.pulsoClientProfile?.id||req.headers['x-pulso-client-profile']||'fe';
   const result=items.map(item=>{const key=crypto.randomBytes(24).toString('hex');grants.set(key,{owner,context,profileId,objectId:item.id,fingerprint:fingerprint(item),until:clock()+3600000});cookies.push(`pulso_studio_read=${key}; Path=${ROOT}/files/${encodeURIComponent(item.id)}/; HttpOnly; SameSite=Strict; Max-Age=3600`);return {...publicItem(item),accessKey:key};});
   if(cookies.length)res.setHeader('Set-Cookie',cookies);send(200,{items:result});return true;
  }
  const rest=pathname.slice((ROOT+'/files/').length),slash=rest.indexOf('/'),id=rest.slice(0,slash),name=rest.slice(slash+1);const item=items.find(x=>x.id===id),meta=item?.files.find(f=>f.name===name);
  if(!meta||grant.objectId!==id||grant.fingerprint!==fingerprint(item)){send(404,{error:'arquivo não catalogado nesta autorização'});return true;}
  const root=fs.realpathSync(item.root),file=fs.realpathSync(path.join(root,name));if(!file.startsWith(root+path.sep))throw Error('invalid_path');const stat=fs.statSync(file),bytes=fs.readFileSync(file);if(!stat.isFile()||bytes.length!==meta.bytes||crypto.createHash('sha256').update(bytes).digest('hex')!==meta.sha256){send(409,{error:'a fonte mudou · revalide o acervo antes de abrir'});return true;}
  const headers={'content-type':meta.mime,'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','accept-ranges':'bytes'};
  if(req.headers.origin==='null'){headers['access-control-allow-origin']='null';headers.vary='Origin';}
  if(/\.html?$/.test(name))headers['content-security-policy']="sandbox allow-scripts; default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; font-src 'self' data:; frame-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'";
  if(new URL(req.url,'http://private').searchParams.has('download'))headers['content-disposition']="attachment; filename*=UTF-8''"+encodeURIComponent(path.basename(name));
  if(/\.(html?|css)$/.test(name)&&!new URL(req.url,'http://private').searchParams.has('download')){const link=u=>{if(!u||/^(?:[a-z]+:|\/\/|#)/i.test(u))return u;let local,target;try{local=new URL(u,'https://studio-source.invalid/'+name);target=decodeURIComponent(local.pathname).replace(/^\/+/,'');}catch{return u;}if(!item.files.some(f=>f.name===target))return u;local.searchParams.set('access',accessKey);return (process.env.PULSO_RUNTIME_PUBLIC_BASE||'')+ROOT+'/files/'+encodeURIComponent(item.id)+'/'+target.split('/').map(encodeURIComponent).join('/')+local.search+local.hash;};let body=bytes.toString('utf8').replace(/(src|href|poster)=(["'])([^"']+)\2/gi,(m,a,q,u)=>a+'='+q+link(u)+q).replace(/url\(\s*(["']?)([^)'"\s]+)\1\s*\)/gi,(m,q,u)=>'url("'+link(u)+'")');headers['content-length']=Buffer.byteLength(body);res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);return true;}
  let start=0,end=stat.size-1,status=200;const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});res.end();return true;}status=206;headers['content-range']=`bytes ${start}-${end}/${stat.size}`;}
  headers['content-length']=end-start+1;res.writeHead(status,headers);res.end(req.method==='HEAD'?undefined:bytes.subarray(start,end+1));return true;
 }catch(e){if(!res.headersSent)send(400,{error:'não foi possível abrir a fonte autorizada'});else res.destroy();return true;}
};}
module.exports={createStudioLibraryApi,sourceProject,scopedItems,ROOT};
