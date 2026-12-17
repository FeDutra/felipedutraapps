'use strict';
const fs=require('node:fs');
const ENDPOINT='http://127.0.0.1:3496/backend/graphql';
const CREDENTIALS='/root/.openclaw/private/pulso-self-engines/ryot/credentials.json';
const EMPTY_ASSETS={s3Images:[],s3Videos:[],remoteImages:[],remoteVideos:[]};
const DETAILS='id title description lot source identifier createdByUserId publishYear publishDate isNsfw genres{name} assets{s3Images s3Videos remoteImages remoteVideos{url source}} bookSpecifics{pages isCompilation}';
const USER='inProgress{id progress state lastUpdatedOn} history{id progress state lastUpdatedOn startedOn finishedOn}';
function plainText(value){return String(value||'').replace(/<\/p>\s*<p[^>]*>/gi,'\n\n').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|apos|#39|nbsp);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&nbsp;':' '})[x]).replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10)));}
const id=x=>{if(typeof x!=='string'||!/^[-A-Za-z0-9_]{1,200}$/.test(x))throw Error('ID Ryot inválido');return x;};
function createClient({credentialPath=CREDENTIALS}={}){
 const credentials=()=>JSON.parse(fs.readFileSync(credentialPath,'utf8'));
 async function graphql(query,variables={},authenticated=true){
  const c=authenticated?credentials():null;
  const r=await fetch(ENDPOINT,{method:'POST',headers:{'content-type':'application/json',...(c?{authorization:'Bearer '+c.apiKey}:{})},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(15000)});
  const j=await r.json();if(!r.ok||j.errors){const e=Error(j.errors?.map(x=>x.message).join('; ')||'Ryot indisponível');e.code='RYOT_API_ERROR';throw e;}return j.data;
 }
 async function raw(idValue){return graphql('query($id:String!){metadataDetails(metadataId:$id){response{'+DETAILS+'}} userMetadataDetails(metadataId:$id){response{'+USER+'}}}',{id:id(idValue)});}
 function normalized(data){const m=data.metadataDetails.response,u=data.userMetadataDetails.response,last=u.inProgress||u.history[0],progress=last?Number(last.progress):0;return {id:m.id,title:m.title,notes:plainText(m.description),progress,total:100,unit:'%',history:u.history.map(x=>({date:x.lastUpdatedOn||x.startedOn||x.finishedOn,notes:'progresso '+x.progress+'%'})),source:'ryot',sourceType:m.source,kind:'reading',pageCount:m.bookSpecifics?.pages||null,updatedAt:last?.lastUpdatedOn||null,createdByUserId:m.createdByUserId};}
 async function get(idValue){return normalized(await raw(idValue));}
 async function health(){const d=await graphql('{coreDetails{version signupAllowed disableTelemetry} userDetails{__typename ...on UserDetails{id name lot isDisabled}}}');return {ok:!d.userDetails.isDisabled,version:d.coreDetails.version,registrationOpen:d.coreDetails.signupAllowed,telemetryDisabled:d.coreDetails.disableTelemetry,authenticated:true,role:d.userDetails.lot,userId:d.userDetails.id};}
 async function list({page=1,take=100}={}){if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(take)||take<1||take>100)throw Error('paginação inválida');const d=await graphql('query($input:UserMetadataListInput!){userMetadataList(input:$input){response{items details{totalItems nextPage}}}}',{input:{lot:'BOOK',search:{page,take}}});const refs=d.userMetadataList.response;return {items:await Promise.all(refs.items.map(get)),total:refs.details.totalItems,nextPage:refs.details.nextPage};}
 function input(value,previous){if(value.pageCount!==undefined&&value.pageCount!==null&&(!Number.isSafeInteger(value.pageCount)||value.pageCount<1||value.pageCount>100000))throw Error('quantidade de páginas inválida');const title=String(value.title??previous?.title??'').trim();if(!title||title.length>200)throw Error('informe título de até200 caracteres');const notes=String(value.notes??plainText(previous?.description)??'');if(notes.length>12000)throw Error('notas acima do limite');return {lot:'BOOK',title,description:notes,assets:previous?.assets||EMPTY_ASSETS,...(previous?{publishYear:previous.publishYear,publishDate:previous.publishDate,isNsfw:previous.isNsfw,genres:previous.genres.map(x=>x.name)}:{}),bookSpecifics:{pages:value.pageCount??previous?.bookSpecifics?.pages??null,isCompilation:previous?.bookSpecifics?.isCompilation??false}};}
 function percent(value){const p=Number(value.progress??0),total=Number(value.total??100);if(!Number.isFinite(p)||!Number.isFinite(total)||total<=0||p<0||p>total)throw Error('progresso inválido');return Math.round(p/total*10000)/100;}
 async function pollProgress(idValue,wanted){for(let n=0;n<25;n++){const v=await get(idValue);if(Math.abs(v.progress-wanted)<0.001)return v;await new Promise(r=>setTimeout(r,200));}const e=Error('Ryot confirmou fila, mas progresso ainda não foi relido; reconciliar este ID, não repetir');e.code='RYOT_PROGRESS_PENDING';e.upstreamId=idValue;throw e;}
 async function setProgress(idValue,wanted){const old=await raw(idValue),u=old.userMetadataDetails.response;if(wanted===normalized(old).progress)return normalized(old);const mutation='mutation($input:[MetadataProgressUpdateInput!]!){deployBulkMetadataProgressUpdate(input:$input)}';
  if(!u.inProgress&&u.history.length){await graphql(mutation,{input:[{metadataId:idValue,change:{changeLatestState:'ON_A_HOLD'}}]});await pollProgress(idValue,99);}
  else if(!u.inProgress){await graphql(mutation,{input:[{metadataId:idValue,change:{createNewInProgress:{startedOn:new Date().toISOString()}}}]});await pollProgress(idValue,0);}
  const change={changeLatestInProgress:String(wanted)};
  await graphql(mutation,{input:[{metadataId:idValue,change}]});return pollProgress(idValue,wanted);
 }
 async function create(value){const data=await graphql('mutation($input:CreateCustomMetadataInput!){createCustomMetadata(input:$input){id}}',{input:input(value)});const createdId=data.createCustomMetadata.id;try{return await setProgress(createdId,percent(value));}catch(e){e.upstreamId=createdId;throw e;}}
 async function update(idValue,value){const previous=await raw(idValue),m=previous.metadataDetails.response;const desired=input(value,m);if(['title','notes','pageCount'].some(key=>Object.hasOwn(value,key)))await graphql('mutation($input:UpdateCustomMetadataInput!){updateCustomMetadata(input:$input)}',{input:{existingMetadataId:id(idValue),update:desired}});return setProgress(idValue,value.progress===undefined?normalized(previous).progress:percent(value));}
 return {get,create,update,list,health,graphql};
}
const client=createClient();module.exports={createClient,...client};
if(require.main===module){let text='';process.stdin.on('data',x=>text+=x);process.stdin.on('end',async()=>{try{const x=JSON.parse(text||'{}');if(!['get','create','update','list','health'].includes(x.action))throw Error('ação inválida');const out=await client[x.action](...(['get'].includes(x.action)?[x.id]:x.action==='update'?[x.id,x.value]:x.action==='create'?[x.value]:[]));console.log(JSON.stringify(out));}catch(e){console.error(JSON.stringify({error:e.message,code:e.code,upstreamId:e.upstreamId}));process.exitCode=1;}});}
