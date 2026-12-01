process.umask(0o077);
const net=require('node:net'),fs=require('node:fs'),{createEngine}=require('./eixo-engine.cjs');const engine=createEngine();const socket=process.env.PULSO_EIXO_SOCKET||'/root/.openclaw/private/pulso-eixo/engine.sock';
const server=net.createServer(s=>{let raw='';s.setTimeout(120000,()=>s.destroy());s.on('data',async b=>{raw+=b;if(raw.length>20000)return s.destroy();if(!raw.includes('\n'))return;s.pause();try{s.end(JSON.stringify({ok:true,data:await engine.run(JSON.parse(raw.trim()))}))}catch(e){s.end(JSON.stringify({ok:false,error:e.message}))}})});
// Never unlink a socket belonging to a live process.
function start(){server.listen(socket,()=>{fs.chmodSync(socket,0o600);console.log('EIXO local bridge ready')})}
if(fs.existsSync(socket)){const probe=net.createConnection(socket);probe.on('connect',()=>{console.error('EIXO bridge already active');probe.destroy();process.exitCode=1});probe.on('error',e=>{if(e.code!=='ECONNREFUSED')throw e;fs.unlinkSync(socket);start()});}else start();
// Explicit maintenance mode: keep manual API available without automatic dispatch/delivery.
if (process.env.PULSO_EIXO_AUTOMATION_PAUSED === '1') {
 console.log('EIXO automatic scheduling and delivery paused for validation');
} else {
let ticking=false;const timer=setInterval(async()=>{if(ticking)return;ticking=true;try{for(const fn of [engine.deliver,engine.schedule]){try{await fn()}catch{console.error('EIXO delivery/schedule pending; retry retains same IDs')}}}finally{ticking=false}},15000);timer.unref();
}
