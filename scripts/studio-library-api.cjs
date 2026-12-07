// Private, explicitly curated source catalog. Never scans arbitrary paths from HTTP input.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT='/api/miniapps/studio-library';
const CATALOG=process.env.PULSO_STUDIO_LIBRARY_FILE||'/root/.openclaw/workspace/artifacts/studio-real-20261130/catalog.json';
const grants=new Map();
function catalog(){return JSON.parse(fs.readFileSync(CATALOG,'utf8'));}
function scopedItems(c,owner,context){
 if(c.owner!==owner)return null;
 if(c.contexts.includes(context))return c.items;
 const ids=c.contextItems?.[context];
 return Array.isArray(ids)?c.items.filter(p=>ids.includes(p.id)):null;
}
function sourceProject(owner,context,id){return scopedItems(catalog(),owner,context)?.find(p=>p.engineProjectId===id);}
function publicItem({root,files,...item}){return {...item,files:files.map(({name,bytes,sha256,mime})=>({name,bytes,sha256,mime}))};}
function createStudioLibraryApi({verify}={}){let verifier=verify;return async(req,res,pathname)=>{
 if(pathname!==ROOT&&!pathname.startsWith(ROOT+'/files/'))return false;
 const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
 try{
  const c=catalog();let owner,context;
  const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];
  if(token){if(!verifier){const{initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const a=getApps().find(a=>a.name==='studio-library')||initializeApp({projectId:'felipedutraapps'},'studio-library');verifier=async t=>(await getAuth(a).verifyIdToken(t)).uid;}owner=await verifier(token);context=new URL(req.url,'http://private').searchParams.get('contextId');}
  else{const key=new URL(req.url,'http://private').searchParams.get('access')||(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('pulso_studio_read='))?.split('=')[1];const g=grants.get(key);if(g&&g.until>Date.now()){owner=g.owner;context=g.context;}else if(key)grants.delete(key);}
  if(!owner){send(401,{error:'sessão necessária'});return true;}
  const items=scopedItems(c,owner,context);if(!items){send(403,{error:'acervo não vinculado a este contexto'});return true;}
  if(!['GET','HEAD'].includes(req.method)){send(405,{error:'somente leitura'});return true;}
  if(pathname===ROOT){for(const[k,v]of grants)if(v.until<Date.now())grants.delete(k);const key=crypto.randomBytes(24).toString('hex');grants.set(key,{owner,context,until:Date.now()+3600000});res.setHeader('Set-Cookie',`pulso_studio_read=${key}; Path=${ROOT}/files/; HttpOnly; SameSite=Strict; Max-Age=3600`);send(200,{items:items.map(p=>({...publicItem(p),accessKey:key}))});return true;}
  const rest=pathname.slice((ROOT+'/files/').length),slash=rest.indexOf('/'),id=rest.slice(0,slash),name=rest.slice(slash+1);const item=items.find(x=>x.id===id),meta=item?.files.find(f=>f.name===name);
  if(!meta){send(404,{error:'arquivo não catalogado'});return true;}
  const root=fs.realpathSync(item.root),file=fs.realpathSync(path.join(root,name));if(!file.startsWith(root+path.sep))throw Error('invalid_path');const stat=fs.statSync(file);
  const headers={'content-type':meta.mime,'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','accept-ranges':'bytes'};
  if(/\.html?$/.test(name))headers['content-security-policy']="sandbox allow-scripts; default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; font-src 'self' data:; frame-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'";
  if(new URL(req.url,'http://private').searchParams.has('download'))headers['content-disposition']="attachment; filename*=UTF-8''"+encodeURIComponent(path.basename(name));
  if(/\.(html?|css)$/.test(name)&&!new URL(req.url,'http://private').searchParams.has('download')){const access=new URL(req.url,'http://private').searchParams.get('access');const link=u=>{if(!u||/^(?:[a-z]+:|\/\/|#)/i.test(u))return u;const parts=u.split('#'),clean=parts[0].split('?')[0],target=path.posix.normalize(path.posix.join(path.posix.dirname(name),clean));if(!item.files.some(f=>f.name===target))return u;return (process.env.PULSO_RUNTIME_PUBLIC_BASE||'')+ROOT+'/files/'+encodeURIComponent(item.id)+'/'+target.split('/').map(encodeURIComponent).join('/')+(access?'?access='+access:'')+(parts[1]?'#'+parts[1]:'');};let body=fs.readFileSync(file,'utf8').replace(/(src|href|poster)=(["'])([^"']+)\2/gi,(m,a,q,u)=>a+'='+q+link(u)+q).replace(/url\(\s*(["']?)([^)'"\s]+)\1\s*\)/gi,(m,q,u)=>'url("'+link(u)+'")');headers['content-length']=Buffer.byteLength(body);res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);return true;}
  let start=0,end=stat.size-1,status=200;const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});res.end();return true;}status=206;headers['content-range']=`bytes ${start}-${end}/${stat.size}`;}
  headers['content-length']=end-start+1;res.writeHead(status,headers);if(req.method==='HEAD')res.end();else fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);return true;
 }catch(e){if(!res.headersSent)send(400,{error:'não foi possível abrir a fonte autorizada'});else res.destroy();return true;}
};}
module.exports={createStudioLibraryApi,sourceProject,scopedItems,ROOT};
