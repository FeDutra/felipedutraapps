import type {SelfCareTarget} from './selfCare';
const ORIGINS=new Set(['https://felipedutraapps.web.app','https://felipedutraapps.firebaseapp.com','https://srv1499601.tailb70e29.ts.net:44989']);
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/;
export type SelfCareRoute={target:SelfCareTarget;view:'mesa'|'bench'};
export function parseSelfCareDeliveryRoute(value:string):SelfCareRoute|null{
 try{const url=new URL(value),q=url.searchParams,contextId=q.get('context')||'',objectId=q.get('care-object')||'',revision=Number(q.get('care-revision')),view=q.get('care-view');
  if(!ORIGINS.has(url.origin)||url.username||url.password||!/^\/pulso\/live\/?$/.test(url.pathname)||q.get('client')!=='fe'||q.get('ambiente')!=='self'||q.get('bench')!=='cuidado'||!ID.test(contextId)||!ID.test(objectId)||!Number.isSafeInteger(revision)||revision<1||!['mesa','bench'].includes(view||''))return null;
  return {target:{kind:'self-care',bench:'cuidado',contextId,objectId,revision},view:view as SelfCareRoute['view']};
 }catch{return null;}
}
export function selfCareDeliveryUrl(target:SelfCareTarget,origin:string,view:SelfCareRoute['view']):string{
 const url=new URL('/pulso/live/',origin);url.search=new URLSearchParams({client:'fe',ambiente:'self',bench:'cuidado',context:target.contextId,'care-object':target.objectId,'care-revision':String(target.revision),'care-view':view}).toString();if(!parseSelfCareDeliveryRoute(url.href))throw Error('destino de cuidado inválido');return url.href;
}

/** Change only the live URL after this editor's confirmed SAVE. Message links stay immutable. */
export function selfCareUrlAfterOwnSave(currentUrl:string,receipt:{action:string;profileId:string;contextId:string;objectId:string;revision:number}):string|null{
 const route=parseSelfCareDeliveryRoute(currentUrl);
 if(!route||receipt.action!=='save'||receipt.profileId!=='fe'||receipt.contextId!==route.target.contextId||receipt.objectId!==route.target.objectId||!Number.isSafeInteger(receipt.revision)||receipt.revision<=route.target.revision)return null;
 const url=new URL(currentUrl);url.searchParams.set('care-revision',String(receipt.revision));return url.href;
}
