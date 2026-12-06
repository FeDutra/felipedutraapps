'use strict';
const fs=require('node:fs');
const path=require('node:path');
const common=require('./oss-integration-common.cjs');
const ROOT=path.join(common.STATE_ROOT,'corvo');
const PILOT='/root/.openclaw/workspace/artifacts/pulso-oss-pilots-20261205/corvo';
let active=false;
function setupFile(profileId){return profileId?path.join(ROOT,'profiles',common.safeId(profileId,'profileId'),'setup.json'):path.join(ROOT,'setup.json');}
function readSetup(profileId){return fs.existsSync(setupFile(profileId))?JSON.parse(fs.readFileSync(setupFile(profileId),'utf8')):{enabled:false,mode:'simulation',provider:'fake',realCertification:'not_configured'};}
function manifestFile(objectId){return path.join(ROOT,'objects',common.safeId(objectId,'objectId')+'.json');}
function publicRecord(value){return value?{...value,files:Object.fromEntries(Object.entries(value.files||{}).map(([kind,item])=>[kind,{...item,path:undefined,url:'/api/miniapps/corvo/files/'+encodeURIComponent(value.contextId)+'/'+encodeURIComponent(value.objectId)+'/'+encodeURIComponent(value.revision)+'/'+kind+'?access='+encodeURIComponent(value.access)}]))}:null;}
function createCorvoApi(){
 return async function handle(req,res,pathname){
  if(!pathname.startsWith('/api/miniapps/corvo'))return false;
  try{
   const fileMatch=pathname.match(/^\/api\/miniapps\/corvo\/files\/([^/]+)\/(sim-[a-f0-9]{32})\/([0-9]+)\/(xml|pdf)$/);
   if(fileMatch){
    if(req.method!=='GET'&&req.method!=='HEAD')throw Object.assign(Error('method_not_allowed'),{status:405});
    const contextId=common.safeId(decodeURIComponent(fileMatch[1]),'contextId'),objectId=common.safeId(fileMatch[2],'objectId'),revision=Number(fileMatch[3]);
    const record=fs.existsSync(manifestFile(objectId))?JSON.parse(fs.readFileSync(manifestFile(objectId),'utf8')):null;
    const access=new URL(req.url,'http://candidate.local').searchParams.get('access');
    if(!record||record.contextId!==contextId||record.revision!==revision||!access||access!==record.access)throw Object.assign(Error('file_grant_invalid'),{status:403});
    const item=record.files[fileMatch[4]],target=path.resolve(PILOT,'state',item.relativePath);
    if(!target.startsWith(path.resolve(PILOT,'state')+path.sep)||!fs.existsSync(target))throw Object.assign(Error('file_not_found'),{status:404});
    res.writeHead(200,{'content-type':fileMatch[4]==='pdf'?'application/pdf':'application/xml','content-length':fs.statSync(target).size,'cache-control':'private, no-store','content-disposition':fileMatch[4]==='pdf'?'inline':'attachment; filename="'+record.objectId+'.xml"'});
    if(req.method==='HEAD'){res.end();return true;}fs.createReadStream(target).pipe(res);return true;
   }
   await common.verifyOwner(req,'corvo-api');
   const profileId=req.pulsoClientProfile?.id;
   if(pathname==='/api/miniapps/corvo/status'){
    if(req.method!=='GET')throw Object.assign(Error('method_not_allowed'),{status:405});
    common.send(res,200,{available:fs.existsSync(path.join(PILOT,'corvo-cli.sh')),active,setup:readSetup(profileId),upstream:{repository:'https://github.com/corvo-technology/corvo-nfse',commit:'4ef9f5c16469418efb24d473c8921f66d2bc4de0',license:'AGPL-3.0'},sdk:{name:'open-nfse',version:'0.11.0'},claims:{simulationOnly:true,legalValidity:false,realInvoice:false,credentials:false,sourceIsolation:'subprocess separado'}});return true;
   }
   if(pathname==='/api/miniapps/corvo/setup'){
    if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
    const body=await common.jsonBody(req);if(body.enabled!==true&&body.enabled!==false)throw Object.assign(Error('invalid_setup'),{status:400});
    const setup={enabled:body.enabled,mode:'simulation',provider:'fake',realCertification:'not_configured',updatedAt:new Date().toISOString()};common.atomicJson(setupFile(profileId),setup);common.send(res,200,{setup});return true;
   }
   if(pathname==='/api/miniapps/corvo/simulate'){
    if(req.method!=='POST')throw Object.assign(Error('method_not_allowed'),{status:405});
    if(!readSetup(profileId).enabled)throw Object.assign(Error('simulation_not_enabled'),{status:409});
    if(active)throw Object.assign(Error('corvo_worker_busy'),{status:429});
    const body=await common.jsonBody(req),contextId=common.safeId(body.contextId,'contextId'),companyId=common.safeId(body.companyId||'synthetic-pulso-review','companyId');
    if(!companyId.startsWith('synthetic-'))throw Object.assign(Error('synthetic_company_required'),{status:400});
    const amountCents=Number(body.amountCents);if(!Number.isSafeInteger(amountCents)||amountCents<1||amountCents>100000000)throw Object.assign(Error('invalid_amount'),{status:400});
    const idempotencyKey=common.safeId(body.idempotencyKey||('pulso-'+Date.now()),'idempotencyKey');
    active=true;try{
     const input={action:'issue',provider:'fake',environment:'simulation',contextId,companyId,idempotencyKey,amountCents};
     const {stdout}=await common.runWithInput(path.join(PILOT,'corvo-cli.sh'),[],JSON.stringify(input),{cwd:PILOT,timeout:110000,maxBuffer:2*1024*1024});
     const result=JSON.parse(stdout);if(!result.ok)throw Error(result.error?.message||'corvo_simulation_failed');
     const record=result.record,existing=fs.existsSync(manifestFile(record.id))?JSON.parse(fs.readFileSync(manifestFile(record.id),'utf8')):null;
     if(existing&&(existing.contextId!==contextId||existing.companyId!==companyId||existing.amountCents!==amountCents))throw Error('simulation_receipt_conflict');
     const manifest={schema:'pulso.corvo.simulation.v1',objectId:record.id,contextId,companyId,revision:record.revision,status:record.status,amountCents,currency:'BRL',simulated:true,legalValidity:false,realInvoiceIssued:false,credentialUsed:false,source:record.source,files:record.artifacts,access:existing?.access||common.grant(),createdAt:existing?.createdAt||record.createdAt,updatedAt:new Date().toISOString()};
     common.atomicJson(manifestFile(record.id),manifest);common.send(res,200,publicRecord(manifest));
    }finally{active=false;}return true;
   }
   if(pathname==='/api/miniapps/corvo/object'){
    if(req.method!=='GET')throw Object.assign(Error('method_not_allowed'),{status:405});
    const url=new URL(req.url,'http://candidate.local'),contextId=common.safeId(url.searchParams.get('contextId'),'contextId'),objectId=common.safeId(url.searchParams.get('objectId'),'objectId'),revision=Number(url.searchParams.get('revision'));
    if(!Number.isSafeInteger(revision)||revision<1)throw Object.assign(Error('invalid_revision'),{status:400});
    const record=fs.existsSync(manifestFile(objectId))?JSON.parse(fs.readFileSync(manifestFile(objectId),'utf8')):null;
    if(!record)throw Object.assign(Error('object_not_found'),{status:404});if(record.contextId!==contextId)throw Object.assign(Error('object_scope_mismatch'),{status:403});if(record.revision!==revision)throw Object.assign(Error('revision_conflict'),{status:409});common.send(res,200,publicRecord(record));return true;
   }
   throw Object.assign(Error('route_not_found'),{status:404});
  }catch(error){const failure=common.publicError(error);common.send(res,failure.status,{error:failure.error});return true;}
 };
}
module.exports={createCorvoApi};
