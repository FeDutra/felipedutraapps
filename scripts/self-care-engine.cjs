const {DatabaseSync}=require('node:sqlite');
const {createHash,randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const stamp=()=>new Date().toISOString();
const day=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
function text(value,label,max=2000){if(typeof value!=='string'||!value.trim()||value.length>max)fail(label+' inválido');return value.trim();}
function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value.slice(0,10)+'T12:00:00Z').toISOString().slice(0,10)!==value.slice(0,10))fail('data inválida');return new Date(value).toISOString();}
function normalize(input){
 const kind=input.kind;if(!['water','habit','cartography'].includes(kind))fail('tipo de registro inválido');
 const value={kind,title:text(input.title,'nome',160),demo:input.demo===true};
 if(kind==='water'){if(!Number.isSafeInteger(input.amountMl)||input.amountMl<1||input.amountMl>10000)fail('informe água em ml, entre 1 e 10000');value.amountMl=input.amountMl;value.occurredAt=validDate(input.occurredAt);}
 if(kind==='habit'){value.checkins=Array.isArray(input.checkins)?input.checkins.map(x=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date+'T12:00:00Z'))||new Date(x.date+'T12:00:00Z').toISOString().slice(0,10)!==x.date||!['done','skipped'].includes(x.status))fail('registro do hábito inválido');return {date:x.date,status:x.status};}):[];if(value.checkins.length>3660||new Set(value.checkins.map(x=>x.date)).size!==value.checkins.length)fail('datas de hábito repetidas ou acima do limite');}
 if(kind==='cartography'){if(!['declared','state','instrument','symbolic'].includes(input.category))fail('camada de cartografia inválida');if(!['confirmed','unconfirmed','contested'].includes(input.confirmation))fail('confirmação inválida');Object.assign(value,{category:input.category,confirmation:input.confirmation,body:text(input.body,'conteúdo',12000),source:text(input.source,'fonte',2000),effectiveAt:validDate(input.effectiveAt)});}
 return value;
}
function createSelfCareEngine({filename='/root/.openclaw/private/pulso-self/care.sqlite'}={}){
 fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});const db=new DatabaseSync(filename);fs.chmodSync(filename,0o600);db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS books(scope TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS receipts(scope TEXT NOT NULL, request TEXT NOT NULL, hash TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(scope,request)); CREATE TABLE IF NOT EXISTS history(scope TEXT NOT NULL, object TEXT NOT NULL, revision INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(scope,object,revision));');
 function operate(scope,input){
  if(!scope?.owner||scope.profileId!=='fe'||!ID.test(scope.contextId))fail('escopo pessoal não autorizado',403);
  if(input.contextId!==scope.contextId)fail('contexto divergente',403);
  const key=JSON.stringify([scope.owner,scope.profileId,scope.contextId]),read=()=>{const row=db.prepare('SELECT data FROM books WHERE scope=?').get(key);return row?JSON.parse(row.data):{schema:'pulso.self-care.v1',owner:scope.owner,profileId:scope.profileId,contextId:scope.contextId,revision:0,objects:[]};};
  if(input.action==='read'||input.action==='export')return read();
  if(input.action==='receipt'){const row=db.prepare('SELECT result FROM receipts WHERE scope=? AND request=?').get(key,text(input.requestId,'pedido',160));return row?{state:'completed',result:JSON.parse(row.result)}:{state:'not_found'};}
  if(input.action==='get'){if(!ID.test(input.objectId))fail('objeto inválido');const book=read(),object=book.objects.find(x=>x.id===input.objectId);if(!object)fail('objeto não localizado neste contexto',404);if(input.revision&&input.revision!==object.revision)fail('a entrega aponta para outra revisão · atualize a referência',409);return object;}
  if(input.action==='history'){return db.prepare('SELECT data FROM history WHERE scope=? AND object=? ORDER BY revision DESC').all(key,input.objectId).map(row=>JSON.parse(row.data));}
  const request=text(input.requestId,'pedido',160);if(!ID.test(request))fail('pedido inválido');const hash=createHash('sha256').update(JSON.stringify(input)).digest('hex');db.exec('BEGIN IMMEDIATE');
  try{
   const receipt=db.prepare('SELECT hash,result FROM receipts WHERE scope=? AND request=?').get(key,request);if(receipt){if(receipt.hash!==hash)fail('pedido já usado para outra operação',409);db.exec('COMMIT');return JSON.parse(receipt.result);}
   const book=read();if(input.baseRevision!==book.revision)fail('o acervo mudou em outra superfície · atualize antes de salvar; edição preservada',409);
   let affected=[];
   if(input.action==='save'){
    const id=input.objectId||randomUUID();if(!ID.test(id))fail('objeto inválido');const existing=book.objects.find(x=>x.id===id);if(existing&&input.objectRevision!==existing.revision)fail('o objeto mudou · edição preservada',409);if(!existing&&input.objectRevision)fail('revisão inicial inválida',409);
    const data=normalize(input.value);if(existing&&(existing.kind!==data.kind||existing.demo!==data.demo))fail('tipo e titularidade de demonstração não podem mudar');
    const object={...data,id,revision:(existing?.revision||0)+1,createdAt:existing?.createdAt||stamp(),updatedAt:stamp()};book.objects=book.objects.filter(x=>x.id!==id).concat(object);affected=[object];
   }else if(input.action==='demo'){
    for(const value of [{id:'demo-water',kind:'water',title:'copo de exemplo',amountMl:250,occurredAt:'2026-01-01T15:00:00.000Z',demo:true},{id:'demo-habit',kind:'habit',title:'pausa de exemplo',checkins:[],demo:true},{id:'demo-map',kind:'cartography',title:'valor de exemplo',body:'exemplo editável; não descreve a pessoa',source:'demonstração PULSO',category:'declared',confirmation:'unconfirmed',effectiveAt:'2026-01-01T15:00:00.000Z',demo:true}]){if(book.objects.some(x=>x.id===value.id))continue;const object={...normalize(value),id:value.id,revision:1,createdAt:stamp(),updatedAt:stamp()};book.objects.push(object);affected.push(object);}
   }else if(input.action==='restore'){
    const backup=input.backup;if(backup?.schema!=='pulso.self-care.v1'||backup.owner!==scope.owner||backup.profileId!==scope.profileId||backup.contextId!==scope.contextId||!Array.isArray(backup.objects)||backup.objects.length>10000)fail('a cópia não pertence a este titular e contexto',403);
    if(new Set(backup.objects.map(x=>x.id)).size!==backup.objects.length)fail('cópia contém objetos repetidos');
    for(const old of backup.objects){if(!ID.test(old.id))fail('objeto inválido na cópia');const existing=book.objects.find(x=>x.id===old.id),data=normalize(old);if(existing&&(existing.kind!==data.kind||existing.demo!==data.demo))fail('cópia incompatível com o objeto');const object={...data,id:old.id,revision:(existing?.revision||0)+1,createdAt:existing?.createdAt||stamp(),updatedAt:stamp()};book.objects=book.objects.filter(x=>x.id!==old.id).concat(object);affected.push(object);}
   }else fail('ação indisponível');
   if(book.objects.length>10000)fail('acervo acima do limite',413);if(affected.length)book.revision++;book.updatedAt=stamp();
   for(const object of affected)db.prepare('INSERT INTO history(scope,object,revision,data) VALUES(?,?,?,?)').run(key,object.id,object.revision,JSON.stringify(object));
   db.prepare('INSERT INTO books(scope,data) VALUES(?,?) ON CONFLICT(scope) DO UPDATE SET data=excluded.data').run(key,JSON.stringify(book));const result={book,affected:affected.map(x=>x.id),requestId:request};db.prepare('INSERT INTO receipts(scope,request,hash,result) VALUES(?,?,?,?)').run(key,request,hash,JSON.stringify(result));db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 return {operate,close:()=>db.close()};
}
module.exports={createSelfCareEngine,normalize,day};
