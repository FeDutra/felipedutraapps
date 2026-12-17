import type {SelfCareTarget} from './selfCare';
export type AutoClipExactTarget={kind:'autoclip';bench:'ritmo';contextId:string;projectId:string;objectId:string;revision:number};
export type CorvoExactTarget={kind:'corvo';bench:'prumo';contextId:string;objectId:string;revision:number};
export type ChatbotxExactTarget={kind:'chatbotx';bench:'vinculo';contextId:string;objectId:string;revision:string};
export type ExactDeliveryTarget=AutoClipExactTarget|CorvoExactTarget|ChatbotxExactTarget|SelfCareTarget;

const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/;

export function exactDeliveryTargetError(target:ExactDeliveryTarget):string|null{
 if(!ID.test(target.contextId)||!ID.test(target.objectId))return 'referência de entrega inválida';
 if(target.kind==='self-care')return target.bench==='cuidado'&&(!target.engine||['beaver','ryot','wger'].includes(target.engine))&&Number.isSafeInteger(target.revision)&&target.revision>0?null:'referência de cuidado inválida';
 if(target.kind==='chatbotx')return target.bench==='vinculo'&&/^[a-zA-Z0-9_-]{1,120}$/.test(target.contextId)&&/^\d{1,24}$/.test(target.objectId)&&/^[a-f0-9]{64}$/.test(target.revision)?null:'referência ChatbotX inválida';
 if(!Number.isSafeInteger(target.revision)||target.revision<1)return 'revisão da entrega inválida';
 if(target.kind==='autoclip'&&(target.bench!=='ritmo'||!ID.test(target.projectId)))return 'referência AutoClip inválida';
 if(target.kind==='corvo'&&target.bench!=='prumo')return 'referência Corvo inválida';
 return null;
}

export function exactDeliveryArtifact(target:ExactDeliveryTarget):string{
 const error=exactDeliveryTargetError(target);if(error)throw Error(error);
 if(target.kind==='self-care')return `<pulso-care context-id="${target.contextId}" object-id="${target.objectId}" revision="${target.revision}"${target.engine?` engine="${target.engine}"`:""} />`;
 if(target.kind==='chatbotx')return `<pulso-chatbotx context-id="${target.contextId}" flow-id="${target.objectId}" revision="${target.revision}" />`;
 return target.kind==='autoclip'
  ? `<pulso-autoclip context-id="${target.contextId}" project-id="${target.projectId}" object-id="${target.objectId}" revision="${target.revision}" />`
  : `<pulso-corvo context-id="${target.contextId}" object-id="${target.objectId}" revision="${target.revision}" />`;
}

export function parseExactDeliveryArtifact(content:string):ExactDeliveryTarget|null{
 const raw=content.trim();
 const care=raw.match(/^<pulso-care context-id="([A-Za-z0-9_.:-]{1,160})" object-id="([A-Za-z0-9_.:-]{1,160})" revision="([0-9]+)"(?: engine="(beaver|ryot|wger)")? \/>$/);
 if(care){const target:SelfCareTarget={kind:'self-care',bench:'cuidado',contextId:care[1],objectId:care[2],revision:Number(care[3]),...(care[4]?{engine:care[4] as SelfCareTarget['engine']}:{})};return exactDeliveryTargetError(target)?null:target;}
 const chatbotx=raw.match(/^<pulso-chatbotx context-id="([a-zA-Z0-9_-]{1,120})" flow-id="(\d{1,24})" revision="([a-f0-9]{64})" \/>$/);
 if(chatbotx)return {kind:'chatbotx',bench:'vinculo',contextId:chatbotx[1],objectId:chatbotx[2],revision:chatbotx[3]};
 const autoclip=raw.match(/^<pulso-autoclip context-id="([A-Za-z0-9_.:-]{1,160})" project-id="([A-Za-z0-9_.:-]{1,160})" object-id="([A-Za-z0-9_.:-]{1,160})" revision="([0-9]+)" \/>$/);
 const corvo=raw.match(/^<pulso-corvo context-id="([A-Za-z0-9_.:-]{1,160})" object-id="([A-Za-z0-9_.:-]{1,160})" revision="([0-9]+)" \/>$/);
 const target:ExactDeliveryTarget|null=autoclip
  ? {kind:'autoclip',bench:'ritmo',contextId:autoclip[1],projectId:autoclip[2],objectId:autoclip[3],revision:Number(autoclip[4])}
  : corvo
   ? {kind:'corvo',bench:'prumo',contextId:corvo[1],objectId:corvo[2],revision:Number(corvo[3])}
   : null;
 if(target&&exactDeliveryTargetError(target))return null;
 return target;
}

export function openExactDelivery(target:ExactDeliveryTarget):void{
 const error=exactDeliveryTargetError(target);if(error)throw Error(error);
 if(typeof window==='undefined')throw Error('navegação de entrega indisponível');
 window.dispatchEvent(new CustomEvent<ExactDeliveryTarget>('pulso:open-exact-delivery',{detail:target}));
}
