// Official runtime: same handlers/data as the private candidate, no dev server or static-file escape.
const http=require('node:http');
const {initializeApp,getApps}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const ALLOWED=new Set(['https://felipedutraapps.web.app','https://felipedutraapps.firebaseapp.com','https://srv1499601.tailb70e29.ts.net:44989','tauri://localhost','https://tauri.localhost','http://tauri.localhost']);
const revision=process.env.PULSO_BUILD_REVISION||require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const state=require('node:path').resolve(process.env.PULSO_RUNTIME_STATE_ROOT||'.preview-private');
const clientProfiles=require('./client-profiles-api.cjs').createClientProfilesApi();
const profileBoundary=require('./client-profile-boundary.cjs').createClientProfileBoundary({profiles:clientProfiles,session:clientProfiles.session});
const runtimeRequests=require('./runtime-request-authority.cjs').createRuntimeRequestAuthority();
const clientSessions=require('./client-sessions-api.cjs').createClientSessionsApi();
const studioLibrary=require('./studio-library-api.cjs').createStudioLibraryApi();
const handlers=[
 require('./self-engines-api.cjs').createSelfEnginesApi({session:clientProfiles.session}),
 require('./self-care-api.cjs').createSelfCareApi({session:clientProfiles.session}),
 require('./verbo-documents-api.cjs').createVerboDocumentsApi().handle,
 studioLibrary,require('./lastro-api.cjs').handle,
 require('./autoclip-api.cjs').createAutoClipApi(),require('./corvo-api.cjs').createCorvoApi(),require('./meetily-api.cjs').createMeetilyApi(),
 require('./work-intake-api.cjs').createWorkIntakeApi(),require('./presence-knowledge-api.cjs').createPresenceKnowledgeApi(),
 require('./voice-transcription-proxy.cjs').handle,require('./eixo-api.cjs').createEixoApi({linkProfileProject:clientProfiles.linkProject,listProfileProjects:clientProfiles.projectBindings}),require('./crm-api.cjs').createCrmApi(),
 require('./personal-whatsapp-api.cjs').createPersonalWhatsAppApi(),require('./mail-connections-api.cjs').createMailConnectionsApi(),require('./vinculo-mail-api.cjs').createVinculoMailApi(),
 require('./chatbotx-api.cjs').createChatbotxApi(),
 require('./autoresponder-api.cjs').createAutoresponderApi(),require('./correspondencias-api.cjs').createCorrespondenciasApi(),
 require('./trama-api.cjs').createTramaApi({stateDir:require('node:path').join(state,'trama-v2')}),
 require('./ritmo-test-source.cjs').handle,require('./forma-test-source.cjs').handle,
 require('./studio-native-api.cjs').createStudioNativeApi({stateDir:require('node:path').join(state,'native')}),
 require('./forma-web-api.cjs').createFormaWebApi({stateDir:require('node:path').join(state,'web')}),
 require('./forma-api.cjs').createFormaApi(),require('./opendesign-preview.cjs').createOpenDesignPreview(),
];
const app=getApps().find(a=>a.name==='official-runtime')||initializeApp({projectId:'felipedutraapps'},'official-runtime');
const server=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Vary','Origin');
 let path;try{path=decodeURIComponent(new URL(req.url,'http://runtime').pathname).replace(/\/+/g,'/');}catch{return send(400,{error:'invalid_path'});}
 const studioFile=path.startsWith('/api/miniapps/studio-library/files/');
 const origin=req.headers.origin;
 // Opaque sandbox origins may request only an existing narrow file grant.
 // Its validator, not this global gate, emits ACAO after every scope/hash check.
 const opaqueStudioRead=origin==='null'&&studioFile&&['GET','HEAD'].includes(req.method);
 if(origin&&!ALLOWED.has(origin)&&!opaqueStudioRead)return send(403,{error:'origin_not_allowed'});
 if(origin&&ALLOWED.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type,Range,X-Pulso-Client-Profile,X-Pulso-Context-Id,X-Pulso-Project-Id,X-Pulso-Object-Id,X-Pulso-File-Name,X-Pulso-Response-Format');res.setHeader('Access-Control-Allow-Methods','GET,HEAD,POST,OPTIONS');res.setHeader('Access-Control-Expose-Headers','Content-Range,Content-Length,X-Pulso-Version');}
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 if(path==='/health')return send(200,{ok:true,revision,mode:'production',authenticatedData:true});
 if(!path.startsWith('/api/'))return send(404,{error:'not_found'});
 // Studio file grants are narrow, short-lived, and checked by that handler itself.
 const grantedFile=(path.startsWith('/api/miniapps/autoclip/files/')||path.startsWith('/api/miniapps/corvo/files/'))&&new URL(req.url,'http://runtime').searchParams.has('access');
 if(!studioFile&&!grantedFile){
  const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)return send(401,{error:'session_required'});
  try{const user=await getAuth(app).verifyIdToken(token,true);if(!user.uid||!user.email||!user.email_verified)return send(403,{error:'verified_google_account_required'});req.pulsoVerifiedUser=user;}catch{return send(401,{error:'invalid_session'});}
 }
 try{
  // A file capability already binds owner, profile, context and object. The
  // catalogue still crosses profileBoundary; iframe/media reads cannot send it.
  if(studioFile){await studioLibrary(req,res,path);return;}
  if(await clientProfiles.handle(req,res,path))return;
  if(await runtimeRequests.handle(req,res,path))return;
  if(await clientSessions.handle(req,res,path))return;
  req=await profileBoundary(req,res,path);if(!req)return;
  for(const handle of handlers)if(await handle(req,res,path))return;send(404,{error:'route_not_found'});}catch{if(!res.headersSent)send(503,{error:'runtime_unavailable'});else res.destroy();}
});
server.requestTimeout=300000;server.headersTimeout=30000;
server.listen(Number(process.env.PORT||3162),'127.0.0.1',()=>console.log('PULSO official runtime ready '+revision));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
