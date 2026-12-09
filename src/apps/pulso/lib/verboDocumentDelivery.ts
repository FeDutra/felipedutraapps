/** Compatibility for persisted VERBO links. The URL identifies an object, not a web page. */
export type VerboDocumentRoute={contextId:string;documentId:string;ambiente:'business'|'self'|'studio'|'home'|'out';clientId?:string};
const ORIGINS=new Set(['https://felipedutraapps.web.app','https://felipedutraapps.firebaseapp.com','https://srv1499601.tailb70e29.ts.net:44989']);
const ID=/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,255}$/;
export function parseVerboDocumentRoute(value:string):VerboDocumentRoute|null{
 try{
  const url=new URL(value),q=url.searchParams,contextId=q.get('context'),documentId=q.get('verbo-project'),ambiente=q.get('ambiente'),clientId=q.get('client');
  if(!ORIGINS.has(url.origin)||url.username||url.password||!/^\/pulso\/live\/?$/.test(url.pathname)||q.get('bench')!=='verbo'||!contextId||!ID.test(contextId)||!documentId||!ID.test(documentId)||!['business','self','studio','home','out'].includes(ambiente||'')||(clientId&&!ID.test(clientId)))return null;
  return {contextId,documentId,ambiente:ambiente as VerboDocumentRoute['ambiente'],...(clientId?{clientId}:{})};
 }catch{return null;}
}
const proseSegments=(text:string)=>text.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`|!\[[^\]]*\]\([^\n)]*\))/g);
function trimBareUrl(value:string){let url=value.replace(/[.,;:!?]+$/,'');while(url.endsWith(')')&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length)url=url.slice(0,-1);return url;}
function projectLinks(text:string,visit:(route:VerboDocumentRoute,label:string)=>void){
 return proseSegments(text).map((part,index)=>index%2?part:part
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s]+?)(?:\s+"[^"]*")?\)/g,(full,label,url)=>{const route=parseVerboDocumentRoute(url);if(!route)return full;visit(route,label.replace(/[*_`]/g,''));return label;})
  .replace(/https?:\/\/[^\s<>"`]+/g,full=>{const url=trimBareUrl(full),route=parseVerboDocumentRoute(url);if(!route)return full;visit(route,'documento no VERBO');return full.slice(url.length);})).join('');
}
export function verboDocumentLinks(text:string){
 const links=new Map<string,{route:VerboDocumentRoute;label:string}>();
 projectLinks(text,(route,label)=>{const key=JSON.stringify(route);if(!links.has(key))links.set(key,{route,label});});
 return [...links.values()];
}
/** Strip technical navigation only in the view; persisted message and document remain untouched. */
export function projectVerboDocumentLinks(text:string){return projectLinks(text,()=>{});}
export function verboDocumentNavigationUrl(route:VerboDocumentRoute,origin:string,mesa=false){
 const url=new URL('/pulso/live/',origin);
 url.searchParams.set('bench','verbo');url.searchParams.set('context',route.contextId);url.searchParams.set('verbo-project',route.documentId);url.searchParams.set('ambiente',route.ambiente);
 if(route.clientId)url.searchParams.set('client',route.clientId);
 if(mesa)url.searchParams.set('mesa','1');
 return url.href;
}
