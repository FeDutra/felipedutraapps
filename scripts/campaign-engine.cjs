// Canonical campaign PLANNING store. Not a copy of tasks, finance or provider campaigns.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createCampaignPlan,campaignModelCatalog}=require('../src/apps/pulso/lib/campaignModels.ts');
const {initialEditing,campaignReading}=require('../src/apps/pulso/lib/campaignPlanning.ts');
const id=v=>{if(typeof v!=='string'||! /^[\w:-]{1,160}$/.test(v))throw Error('identificador inválido');return v};
const text=(v,max=2000)=>{if(typeof v!=='string'||v.length>max)throw Error('texto inválido');return v};
function validateEditing(plan,input){
 if(!input||!text(input.title,240).trim())throw Error('informe o nome da campanha');
 const out=initialEditing(plan);out.title=input.title.trim();out.notes=text(input.notes,10000);
 for(const role of Object.keys(out.offers))for(const key of Object.keys(out.offers[role]))out.offers[role][key]=text(input.offers?.[role]?.[key]);
 for(const key of Object.keys(out.actions)){
  const a=input.actions?.[key];if(!a||!['draft','ready'].includes(a.state))throw Error('atividade inválida');
  for(const field of ['channel','audience','assignee','date','evidence'])out.actions[key][field]=text(a[field]);
  if(a.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!Number.isFinite(Date.parse(a.date))||new Date(a.date).toISOString().slice(0,10)!==a.date))throw Error('data inválida');
  if(a.state==='ready'&&(!a.evidence.trim()||!a.assignee.trim()||!a.date))throw Error('preparada exige responsável, data e evidência');
  out.actions[key].state=a.state;
 }
 return out;
}
function createCampaignEngine({dir='/root/.openclaw/private/pulso-campaigns'}={}){
 fs.mkdirSync(dir,{recursive:true,mode:0o700});const file=path.join(dir,'planning.sqlite'),db=new DatabaseSync(file);fs.chmodSync(file,0o600);
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS campaigns(owner TEXT,context TEXT,id TEXT,revision INTEGER,value TEXT,PRIMARY KEY(owner,context,id)); CREATE TABLE IF NOT EXISTS receipts(owner TEXT,context TEXT,id TEXT,hash TEXT,value TEXT,PRIMARY KEY(owner,context,id));');
 const read=(owner,context,cid)=>{const row=db.prepare('SELECT value FROM campaigns WHERE owner=? AND context=? AND id=?').get(owner,context,cid);if(!row)throw Error('campanha não encontrada neste contexto');return JSON.parse(row.value)};
 function run(owner,x){
  id(owner);const context=id(x.contextId);
  if(x.action==='campaignRead')return {models:campaignModelCatalog(),records:db.prepare('SELECT value FROM campaigns WHERE owner=? AND context=? ORDER BY rowid DESC').all(owner,context).map(r=>JSON.parse(r.value))};
  if(!['campaignCreate','campaignSave'].includes(x.action))throw Error('operação não disponível');
  const request=id(x.requestId),hash=crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
  db.exec('BEGIN IMMEDIATE');try{
   const receipt=db.prepare('SELECT * FROM receipts WHERE owner=? AND context=? AND id=?').get(owner,context,request);
   if(receipt){if(receipt.hash!==hash)throw Error('pedido já usado com outro conteúdo');db.exec('COMMIT');return JSON.parse(receipt.value)}
   let record;
   if(x.action==='campaignCreate'){
    const campaignId=id(x.campaignId),businessId=id(x.businessId);
    if(db.prepare('SELECT id FROM campaigns WHERE owner=? AND context=? AND id=?').get(owner,context,campaignId))throw Error('campanha já existe · atualize a biblioteca');
    const plan=createCampaignPlan({ownerId:owner,businessId,campaignId,title:text(x.title,240),modelId:x.modelId});
    record={id:campaignId,contextId:context,businessId,revision:1,demo:x.demo===true,plan,editing:initialEditing(plan)};
   }else{
    record=read(owner,context,id(x.campaignId));if(record.revision!==x.revision)throw Error('outra edição foi salva · seu rascunho foi preservado; consulte a versão atual antes de conciliar');
    record.editing=validateEditing(record.plan,x.editing);record.revision++;
   }
   const value=JSON.stringify(record);db.prepare('INSERT INTO campaigns VALUES(?,?,?,?,?) ON CONFLICT(owner,context,id) DO UPDATE SET revision=excluded.revision,value=excluded.value').run(owner,context,record.id,record.revision,value);
   db.prepare('INSERT INTO receipts VALUES(?,?,?,?,?)').run(owner,context,request,hash,value);db.exec('COMMIT');return record;
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {run,close:()=>db.close(),reading:campaignReading};
}
module.exports={createCampaignEngine,validateEditing};
