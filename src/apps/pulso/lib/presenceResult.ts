/** Semantic presentation: source content is never rewritten or treated as a command. */
export const PULSO_DOCUMENT_PATTERN=/<p(?:ulso|olso|uls)-doc\s+id="([^"]+)"\s+title="([^"]+)">([\s\S]*?)<\/p(?:ulso|olso|uls)-doc>/i;
export const PRESENCE_BENCHES=['eixo','trama','forma','verbo','ritmo','eco','forja','lastro','vinculo','vetor'] as const;
export type PresenceBench=typeof PRESENCE_BENCHES[number];
export const PRESENCE_NAV_PATTERN=/<pulso-nav\s+bench="(eixo|trama|forma|verbo|ritmo|eco|forja|lastro|vinculo|vetor)"(?:\s+source-id="([a-z0-9][a-z0-9._:-]{2,159})")?(?:\s+title="([^"]+)")?\s*\/>/g;
export const EIXO_DESTINATION_PATTERN=/<pulso-eixo\s+project-id="([a-f0-9-]{36})"(?:\s+task-id="([a-f0-9-]{36})")?\s*\/>/g;
export type EixoDestination={projectId:string;taskId?:string};
export function eixoDestinations(text:string):EixoDestination[]{
 const unique=new Map<string,EixoDestination>();
 for(const m of text.matchAll(EIXO_DESTINATION_PATTERN))unique.set(m[1]+':'+(m[2]||''),{projectId:m[1],...(m[2]?{taskId:m[2]}:{})});
 return [...unique.values()];
}
export type PresenceDestination={type:'bench';bench:PresenceBench;sourceId?:string;label:string}|{type:'project';projectId:string;taskId?:string;label:string};
export function parsePulsoDocument(text:string,contextId?:string):{displayText:string;artifact:{kind?:'response';id:string;title:string;content:string;contextId?:string}|null}{const match=text.match(PULSO_DOCUMENT_PATTERN);return {displayText:match?text.replace(PULSO_DOCUMENT_PATTERN,'').trim():text,artifact:match?{id:match[1],title:match[2],content:match[3].trim(),contextId}:null};}
export function presenceDestinations(text:string):PresenceDestination[]{
 const result:PresenceDestination[]=[...text.matchAll(PRESENCE_NAV_PATTERN)].map(m=>({type:'bench',bench:m[1] as PresenceBench,...(m[2]?{sourceId:m[2]}:{}),label:m[3]||m[1].toUpperCase()}));
 for(const target of eixoDestinations(text))result.push({type:'project',...target,label:target.taskId?'tarefa no EIXO':'projeto no EIXO'});
 return result;
}
export function presenceLinks(text:string){
 const links:{url:string;label:string}[]=[];
 const add=(url:string,label?:string)=>{try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||links.some(l=>l.url===url))return;links.push({url,label:label?.replace(/[*_`]/g,'')||u.hostname.replace(/^www\./,'')});}catch{}};
 // Do not turn fenced code or image URLs into navigation.
 let rest=text.replace(/```[\s\S]*?```/g,'').replace(/!\[[^\]]*\]\([^)]+\)/g,'');
 rest=rest.replace(/\[([^\]]+)\]\((https?:\/\/[^\s]+)(?:\s+"[^"]*")?\)/g,(_,label,url)=>{add(url,label);return '';});
 for(const m of rest.matchAll(/https?:\/\/[^\s<>"`]+/g)){let url=m[0].replace(/[.,;:!?]+$/,'');while(url.endsWith(')')&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length)url=url.slice(0,-1);add(url);}
 return links;
}
export function presenceResult(text:string,explicitDocument=false){
 const document=parsePulsoDocument(text).artifact;
 const body=document?.content||text;
 const links=presenceLinks(body),destinations=presenceDestinations(body);
 const visual=/```mermaid\b|!\[[^\]]*\]\(|https?:\/\/[^\s<>]+\.pdf(?:[?#\s)]|$)/i.test(body);
 // A link-only legacy pulso-doc is an envelope, not a document worth an extra click.
 const remainder=body.replace(/\[[^\]]+\]\(https?:\/\/[^\s]+\)/g,'').replace(/https?:\/\/[^\s<>]+/g,'').replace(/[\s*#_`.,:;!—-]/g,'');
 const isDocument=visual||((!!document||explicitDocument)&&!(links.length&&remainder.length===0));
 return {kind:isDocument?'document':destinations.length||/<pulso-chatbotx\s+context-id=/.test(body)?'navigation':links.length?'link':'message',links,destinations,summary:body.replace(/<[^>]+>/g,'').replace(/!\[[^\]]*\]\([^)]+\)/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[#*`_]/g,'').replace(/\s+/g,' ').trim().slice(0,140)} as const;
}

/** Delivery controls must not silently degrade into ordinary dock navigation. */
export function deliveryDestinationError(target:PresenceDestination):string|null{
 if(target.type==='project')return null;
 if(!target.sourceId)return 'destino exato não informado · acesso à entrega pendente';
 if(target.bench!=='forma')return 'abertura desta entrega ainda não integrada · bancada genérica não será aberta';
 return null;
}

/** Delivery controls must not silently degrade into ordinary dock navigation. */
export function deliveryDestinationError(target:PresenceDestination):string|null{
 if(target.type==='project')return null;
 if(!target.sourceId)return 'destino exato não informado · acesso à entrega pendente';
 if(!['trama','forma','verbo','ritmo','eco','lastro','vinculo','vetor'].includes(target.bench))return 'abertura desta entrega ainda não integrada · bancada genérica não será aberta';
 return null;
}
