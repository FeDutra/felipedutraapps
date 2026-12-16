const {cleanId}=require('./verbo-document-domain.cjs');
const invalid=()=>{throw Object.assign(Error('acervo VERBO inválido · original preservado'),{status:400});};
function validateBook(book){
 if(!book||book.schema!==1||typeof book.stamp!=='string'||!book.stamp||book.stamp.length>160||!Array.isArray(book.folders)||!Array.isArray(book.projects))invalid();
 const ids=new Set(),projects=new Set();
 for(const f of book.folders){if(!f||typeof f.name!=='string'||f.name.length>240||ids.has(f.id))invalid();cleanId(f.id,'pasta');ids.add(f.id);}
 const part=p=>{if(!p||typeof p.title!=='string'||p.title.length>240||typeof p.text!=='string'||p.text.length>300000||(p.blocks!==undefined&&!Array.isArray(p.blocks)))invalid();cleanId(p.id,'seção');};
 for(const p of book.projects){
  if(!p||projects.has(p.id)||!ids.has(p.folderId)||typeof p.title!=='string'||p.title.length>240||typeof p.brief!=='string'||p.brief.length>12000||!Number.isSafeInteger(p.revision)||p.revision<0||!Array.isArray(p.parts)||!Array.isArray(p.fragments)||!Array.isArray(p.versions))invalid();
  cleanId(p.id,'documento');projects.add(p.id);p.parts.forEach(part);p.fragments.forEach(part);
  for(const v of p.versions){if(!v||typeof v.title!=='string'||typeof v.brief!=='string'||!Number.isFinite(v.at)||!Array.isArray(v.parts)||!Array.isArray(v.fragments))invalid();cleanId(v.id,'versão');v.parts.forEach(part);v.fragments.forEach(part);}
 }
 const payload=JSON.stringify(book);if(Buffer.byteLength(payload)>850000)throw Object.assign(Error('acervo excede limite · original preservado'),{status:413});
 return payload;
}
function validateBookContinuity(previous,next){
 for(const old of previous.projects){const current=next.projects.find(p=>p.id===old.id);if(!current)continue;if(current.revision<old.revision||current.versions.length<old.versions.length||old.versions.some((v,i)=>JSON.stringify(v)!==JSON.stringify(current.versions[i])))throw Object.assign(Error('histórico ou revisão do documento mudou · original preservado'),{status:409});}
}
module.exports={validateBook,validateBookContinuity};
