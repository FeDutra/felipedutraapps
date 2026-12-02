'use strict';
const {FinanceError,loadRegistry,selectBinding,publicBinding,readSnapshot}=require('./index.cjs');
function createEngineHandler({verify,registry=loadRegistry,reader=readSnapshot}={}){
 let check=verify;
 return async(req,res,pathname)=>{
  if(!['/api/pulso/lastro/engines/connections','/api/pulso/lastro/engines/snapshot'].includes(pathname))return false;
  const controller=new AbortController();const cancel=()=>{if(!res.writableEnded)controller.abort();};req.once?.('aborted',cancel);res.once?.('close',cancel);
  const send=(status,data)=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
  try{
   if(req.method!=='POST')throw new FinanceError('method_not_allowed',405);
   const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];if(!token)throw new FinanceError('authentication_required',401);
   if(!check){const {getApps,initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='lastro-engines')||initializeApp({projectId:'felipedutraapps'},'lastro-engines');check=t=>getAuth(app).verifyIdToken(t,true);}
   let user;try{user=await check(token);}catch{throw new FinanceError('invalid_session',401);}if(!user?.uid)throw new FinanceError('invalid_session',401);
   const bindings=await registry();
   if(pathname.endsWith('/connections')){send(200,{version:1,engines:bindings.filter(b=>b.allowedUids.includes(user.uid)).map(publicBinding),bankConnection:{provider:'pluggy',state:'existing_projection_preserved',newConsent:'not_implemented_here',payments:false},configured:bindings.some(b=>b.allowedUids.includes(user.uid))});return true;}
   let size=0;const parts=[];for await(const part of req){size+=part.length;if(size>8192)throw new FinanceError('request_too_large',413);parts.push(part);}
   let input;try{input=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new FinanceError('invalid_request',400);}
   if(!input||Object.keys(input).some(k=>!['bindingId','period','costCenterId'].includes(k)))throw new FinanceError('invalid_request',400);
   const binding=selectBinding(bindings,user.uid,input.bindingId);send(200,await reader(binding,input.period,{signal:controller.signal,costCenterId:input.costCenterId}));
  }catch(e){send(e instanceof FinanceError?e.status:503,{error:e instanceof FinanceError?e.code:'finance_engine_unavailable'});}finally{req.off?.('aborted',cancel);res.off?.('close',cancel);}return true;
 };
}
module.exports={createEngineHandler};
