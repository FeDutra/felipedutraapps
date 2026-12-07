const crypto=require('node:crypto');
const cleanId=(v,label)=>{if(typeof v!=='string'||!/^[-a-zA-Z0-9_:.]{1,160}$/.test(v))throw Error(label+' inválido');return v;};
const text=(v,label,max=120000)=>{if(typeof v!=='string'||v.length>max)throw Error(label+' inválido');return v;};
function upsertDocument(book,input){
 cleanId(input.documentId,'documento');cleanId(input.folderId,'pasta');text(input.title,'título',240);text(input.folderName,'nome da pasta',240);text(input.text,'texto');
 if(!input.title.trim()||!input.folderName.trim())throw Error('título e pasta obrigatórios');
 if(book.schema!==1||!Array.isArray(book.projects)||!Array.isArray(book.folders)||typeof book.stamp!=='string')throw Error('acervo VERBO inválido');
 const old=book.projects.find(p=>p.id===input.documentId);
 if(old&&input.expectedRevision!==old.revision)throw Error('documento mudou · consulte a revisão antes de salvar');
 if(!old&&input.expectedRevision!==null)throw Error('criação exige expectedRevision null');
 const copy=structuredClone(book),at=Date.now();
 const partId=old?.parts[0]?.id||input.documentId+'-text';
 const project={...(old||{}),id:input.documentId,folderId:input.folderId,title:input.title.trim(),brief:text(input.brief||'','briefing',12000),parts:[{id:partId,title:input.partTitle||'documento',text:input.text}],fragments:old?.fragments||[],revision:(old?.revision??-1)+1,versions:old?[...old.versions,{id:crypto.randomUUID(),at,title:old.title,brief:old.brief,parts:old.parts,fragments:old.fragments}]:[],status:'draft',provenance:{source:input.source||'agent',requestId:input.requestId,updatedAt:at}};
 if(old&&old.parts.length>1)throw Error('documento com múltiplas seções exige edição por seção · original preservado');
 if(!copy.folders.some(f=>f.id===input.folderId))copy.folders.push({id:input.folderId,name:input.folderName.trim()});
 copy.projects=old?copy.projects.map(p=>p.id===old.id?project:p):[...copy.projects,project];copy.stamp=crypto.randomUUID();
 return {book:copy,document:project};
}
module.exports={upsertDocument,cleanId};
