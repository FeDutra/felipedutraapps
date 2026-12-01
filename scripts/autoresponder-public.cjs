// Public token callbacks only. API, login, campaigns and contact enumeration are never proxied.
const http=require('node:http'),{execFileSync}=require('node:child_process');
const PREFIX='/correspondencias';
function permitted(method,path){return ['GET','POST','HEAD'].includes(method)&&!path.includes('..')&&(
 /^\/email\/(unsubscribe|dnc)\/[a-zA-Z0-9_-]{8,128}(?:\/[a-zA-Z0-9_%+=@.-]{1,512}){0,2}$/.test(path)||
 method!=='POST'&&(/^\/email\/[a-zA-Z0-9_-]{8,128}\.gif$/.test(path)||/^\/r\/[a-zA-Z0-9_-]{8,128}$/.test(path)));}
function address(){return execFileSync('docker',['inspect','-f','{{(index .NetworkSettings.Networks "pulso-autoresponder-pilot_pilot").IPAddress}}','pulso-autoresponder-pilot-web-1'],{encoding:'utf8',timeout:5000}).trim();}
function createServer({ip=address}={}){return http.createServer(async(req,res)=>{const url=new URL(req.url,'https://fio.felipedutra.com');const path=url.pathname.startsWith(PREFIX+'/')?url.pathname.slice(PREFIX.length):'';
 if(req.method==='GET'&&url.pathname===PREFIX+'/health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end('{"service":"correspondencias-callbacks","scope":"token-links-only"}');return;}
 if(!permitted(req.method,path)){res.writeHead(404);res.end('não encontrado');return;}
 try{let body=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>8192){res.writeHead(413);res.end();return;}body.push(chunk);}const host=ip();if(!/^172\.\d+\.\d+\.\d+$/.test(host))throw Error('private address');const upstream=new URL('http://'+host+path);const ct=url.searchParams.get('ct');if(ct&&ct.length<4096&&/^[a-zA-Z0-9+/=_-]+$/.test(ct))upstream.searchParams.set('ct',ct);const response=await fetch(upstream,{method:req.method,headers:{Host:'fio.felipedutra.com','X-Forwarded-Proto':'https','X-Forwarded-Prefix':PREFIX,'Content-Type':req.headers['content-type']||'application/x-www-form-urlencoded'},...(req.method==='POST'?{body:Buffer.concat(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(20000)});
 let data=Buffer.from(await response.arrayBuffer());const headers={'content-type':response.headers.get('content-type')||'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'};
 const loc=response.headers.get('location');if(loc){const target=new URL(loc,'https://fio.felipedutra.com'+PREFIX+'/');if(target.protocol!=='https:'||target.username||target.password||(!path.startsWith('/r/')&&(target.hostname!=='fio.felipedutra.com'||!target.pathname.startsWith(PREFIX+'/'))))throw Error('unexpected redirect');headers.location=target.toString();}
 res.writeHead(response.status,headers);res.end(data);
 }catch{res.writeHead(503,{'content-type':'text/plain; charset=utf-8'});res.end('Não foi possível confirmar agora. Tente novamente.');}
 });}
module.exports={permitted,createServer};if(require.main===module)createServer().listen(3191,'127.0.0.1');
