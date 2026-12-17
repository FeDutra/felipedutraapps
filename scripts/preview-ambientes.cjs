// Development preview: hot reload, local data, no production API execution.
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const handleVoiceTranscription = require('./voice-transcription-proxy.cjs').handle;
const clientProfiles=require('./client-profiles-api.cjs').createClientProfilesApi();
const runtimeRequests=require('./runtime-request-authority.cjs').createRuntimeRequestAuthority();
const clientSessions=require('./client-sessions-api.cjs').createClientSessionsApi();
const verboDocuments=require('./verbo-documents-api.cjs').createVerboDocumentsApi();
const profileBoundary=require('./client-profile-boundary.cjs').createClientProfileBoundary({profiles:clientProfiles,session:clientProfiles.session});
const handleEixo = require('./eixo-api.cjs').createEixoApi({linkProfileProject:clientProfiles.linkProject,listProfileProjects:clientProfiles.projectBindings});
const handleCrm = require('./crm-api.cjs').createCrmApi();
const handleMailConnections = require('./mail-connections-api.cjs').createMailConnectionsApi();
const handleVinculoMailApi = require('./vinculo-mail-api.cjs').createVinculoMailApi();
const handleSelfEngines=require('./self-engines-api.cjs').createSelfEnginesApi({session:clientProfiles.session});
const handleSelfCare = require('./self-care-api.cjs').createSelfCareApi({session:clientProfiles.session});
const handleChatbotx = require('./chatbotx-api.cjs').createChatbotxApi();
const handleAutoresponder = require('./autoresponder-api.cjs').createAutoresponderApi();
const handleCorrespondencias = require('./correspondencias-api.cjs').createCorrespondenciasApi();
const handleTramaApi = require('./trama-api.cjs').createTramaApi();
const handleOpenDesignPreview = require('./opendesign-preview.cjs').createOpenDesignPreview();
const handleRitmoTestSource = require('./ritmo-test-source.cjs').handle;
const handleFormaTestSource = require('./forma-test-source.cjs').handle;
const handleFormaApi = require('./forma-api.cjs').createFormaApi();
const handleFormaWebApi = require('./forma-web-api.cjs').createFormaWebApi();
const handleStudioLibrary = require('./studio-library-api.cjs').createStudioLibraryApi();
const handleStudioNativeApi = require('./studio-native-api.cjs').createStudioNativeApi();
const handlePresenceKnowledge = require('./presence-knowledge-api.cjs').createPresenceKnowledgeApi();
const handleWorkIntake = require('./work-intake-api.cjs').createWorkIntakeApi();
const handleLastro = require('./lastro-api.cjs').handle;
const handleAutoClip = require('./autoclip-api.cjs').createAutoClipApi();
const handleCorvo = require('./corvo-api.cjs').createCorvoApi();
const handleMeetily = require('./meetily-api.cjs').createMeetilyApi();
const {BUSINESS_PREVIEW_CSP}=require('./preview-security.cjs');
const staticPreview=process.env.PULSO_PREVIEW_STATIC==='1';
const realBusiness = process.env.PULSO_BUSINESS_WEB === '1';
const port = Number(process.env.PORT || 3108);
const internalPort = Number(process.env.PULSO_PREVIEW_INTERNAL_PORT || 33108);
const publicUrl = new URL(process.env.PUBLIC_URL || `http://127.0.0.1:${port}/pulso/live/`);
const revision = require('node:child_process').execFileSync('git',['rev-parse','--short=8','HEAD'],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'}).trim();
const env = Object.fromEntries(['PATH', 'HOME', 'USER', 'LANG', 'TZ', 'TERM', 'NODE_OPTIONS'].filter(key => process.env[key]).map(key => [key, process.env[key]]));
Object.assign(env, {
  PULSO_BUILD_REVISION: revision,
  PULSO_PREVIEW: '1', NEXT_PUBLIC_PULSO_PREVIEW: '1',
  NEXT_PUBLIC_PULSO_DATA_MODE: 'mock',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'ambientes-preview-placeholder',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'ambientes-preview-local',
  PULSO_PREVIEW_ORIGIN: publicUrl.hostname,
});
if (realBusiness) {
  // Reuse the existing public Firebase configuration; no credentials copied.
  const parsed = require('node:util').parseEnv(fs.readFileSync(path.resolve(__dirname, '../.env.production'), 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    if (/^NEXT_PUBLIC_(FIREBASE_|PULSO_(DATA_MODE|WORKSPACE_ID|AUTH_MODE|AUTO_SEED)$)/.test(key)) env[key] = value;
  }
  env.PULSO_PREVIEW = '0'; env.NEXT_PUBLIC_PULSO_PREVIEW = '0';
  env.NEXT_PUBLIC_PULSO_BUSINESS_WEB = '1';
  env.NEXT_PUBLIC_PULSO_PRESENCE_CONVERSATION = '1';
}
env.PULSO_PREVIEW_INTERNAL_PORT=String(internalPort);
const next = spawn(process.execPath, staticPreview ? [path.join(__dirname,'preview-static.cjs')] : [require.resolve('next/dist/bin/next'), 'dev', '--webpack', '--hostname', '127.0.0.1', '--port', String(internalPort)], {
  cwd: path.resolve(__dirname, '..'), env, stdio: 'inherit',
});
const proxy = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, 'http://preview.local');
  requestUrl.searchParams.delete('openclaw_portal');
  let pathname;
  try { pathname = decodeURIComponent(requestUrl.pathname).replace(/\/+/g, '/'); }
  catch { response.writeHead(400); return response.end(); }
  if (pathname === '/__pulso_preview') {
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return response.end(JSON.stringify({ revision, mode:staticPreview?'production-static':'development', data:realBusiness ? 'canonical-firestore' : 'local-browser', productionAccess:realBusiness, hotReload:!staticPreview, privatePreview:true }));
  }
  if(realBusiness && await clientProfiles.handle(request,response,pathname))return;
  if(realBusiness && await runtimeRequests.handle(request,response,pathname))return;
  if(realBusiness && await clientSessions.handle(request,response,pathname))return;
  if(realBusiness && pathname.startsWith('/api/')){request=await profileBoundary(request,response,pathname);if(!request)return;}
  if(realBusiness && await verboDocuments.handle(request,response,pathname))return;
  // Canonical-data canary must retain ordinary voice; synthetic previews stay isolated.
  if (realBusiness && await handleStudioLibrary(request,response,pathname)) return;
  if (realBusiness && await handleLastro(request,response,pathname)) return;
  if (realBusiness && await handleAutoClip(request,response,pathname)) return;
  if (realBusiness && await handleCorvo(request,response,pathname)) return;
  if (realBusiness && await handleMeetily(request,response,pathname)) return;
  if (realBusiness && await handleWorkIntake(request,response,pathname)) return;
  if (realBusiness && await handlePresenceKnowledge(request,response,pathname)) return;
  if (realBusiness && await handleVoiceTranscription(request,response,pathname)) return;
  if (realBusiness && await handleEixo(request,response,pathname)) return;
  if (realBusiness && await handleCrm(request,response,pathname)) return;
  if (realBusiness && await handleMailConnections(request,response,pathname)) return;
  if (realBusiness && await handleVinculoMailApi(request,response,pathname)) return;
  if (realBusiness && await handleSelfEngines(request,response,pathname)) return;
  if (realBusiness && await handleSelfCare(request,response,pathname)) return;
  if (realBusiness && await handleChatbotx(request,response,pathname)) return;
  if (realBusiness && await handleAutoresponder(request,response,pathname)) return;
  if (realBusiness && await handleCorrespondencias(request,response,pathname)) return;
  if (await handleTramaApi(request,response,pathname)) return;
  if (realBusiness && await handleRitmoTestSource(request,response,pathname)) return;
  if (realBusiness && await handleFormaTestSource(request,response,pathname)) return;
  if (realBusiness && await handleStudioNativeApi(request,response,pathname)) return;
  if (realBusiness && await handleFormaWebApi(request,response,pathname)) return;
  if (realBusiness && await handleFormaApi(request,response,pathname)) return;
  if (realBusiness && await handleOpenDesignPreview(request,response,pathname)) return;
  // Exact synthetic fixtures only. Never forwards a production API.
  if (request.method === 'GET' && ['/api/miniapps/preview/lab/capa', '/api/miniapps/preview/lab/conteudo'].includes(pathname)) {
    const cover = pathname.endsWith('/capa');
    response.writeHead(200, {'content-type':'text/html; charset=utf-8', 'cache-control':'no-store', 'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"});
    return response.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>body{margin:0;padding:8%;background:#15151b;color:#eee;font:24px sans-serif}small{opacity:.5}h1{font-size:clamp(28px,5vw,60px);font-weight:400}</style><small>Material fictício · versão 1</small><h1>${cover ? 'Uma ideia começa aqui.' : 'Espaço para desenvolver a ideia.'}</h1><p>${cover ? 'Capa para testar navegação e revisão.' : 'Segunda página para testar pedidos independentes.'}</p></html>`);
  }
  if (pathname.startsWith('/api/') || !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    response.writeHead(409, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return response.end(JSON.stringify({ code: 'preview_only', message: 'Esta prévia não executa APIs de produção.' }));
  }
  const upstream = http.request({ hostname: '127.0.0.1', port: internalPort, path: requestUrl.pathname + requestUrl.search, method: request.method, headers: {...request.headers, host:`127.0.0.1:${internalPort}`, 'x-forwarded-host':request.headers.host} }, result => {
    response.writeHead(result.statusCode, {
      ...result.headers,
      'content-security-policy': realBusiness ? BUSINESS_PREVIEW_CSP : `connect-src 'self';`,
      'cache-control': staticPreview && pathname.startsWith('/_next/static/') ? 'public, max-age=31536000, immutable' : 'no-store',
      'x-pulso-preview': 'isolated-local-data',
    });
    result.pipe(response);
  });
  upstream.on('error', () => {
    if (!response.headersSent) response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '2' });
    response.end('A prévia está iniciando. Atualize em alguns segundos.');
  });
  request.pipe(upstream);
});
proxy.on('upgrade', (request, socket, head) => {
  if (staticPreview || !request.url.startsWith('/_next/')) return socket.destroy();
  const upstream = net.connect(internalPort, '127.0.0.1', () => {
    upstream.write(`${request.method} ${request.url} HTTP/${request.httpVersion}\r\n` + request.rawHeaders.reduce((lines, value, index, values) => index % 2 ? lines : lines + `${value}: ${values[index + 1]}\r\n`, '') + '\r\n');
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});
proxy.listen(port, '127.0.0.1', () => console.log(`PULSO preview listening on loopback port ${port}; mode=${staticPreview ? 'production-static' : 'development'}.`));
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  proxy.close();
  next.kill('SIGTERM');
  setTimeout(() => process.exit(process.exitCode || 0), 2000).unref();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
next.on('exit', code => { if (!stopping && code) process.exitCode = code; stop(); });
