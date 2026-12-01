/** Shared request/receipt contract. Engine availability is runtime evidence, never catalog membership. */
export type StudioApp='eco'|'ritmo';
export const STUDIO_ENGINES=[
 {id:'higgsfield',app:'ritmo',name:'Higgsfield · Cinema Studio',checkpoint:'higgsfield/cinema-studio/4.0',adapter:'higgsfield-api',purpose:'tomadas · API paga',min:4,max:30,skill:'pulso-miniapp-workflows',license:'comercial · conta/cota a verificar',origin:'https://docs.higgsfield.ai/docs/models/cinema-studio-4/generate.md'},
 {id:'ace-step',app:'eco',name:'ACE-Step 1.5',checkpoint:'acestep-v15-turbo',adapter:'ace-http',purpose:'música',min:10,max:60,skill:'symbolic-sound-direction',license:'MIT · conferir checkpoint',origin:'https://github.com/ace-step/ACE-Step-1.5'},
 {id:'stable-sfx',app:'eco',name:'Stable Audio Small-SFX',checkpoint:'stable-audio-3-small-sfx',adapter:'comfy-workflow',purpose:'efeitos e ambiências',min:1,max:30,skill:'symbolic-sound-direction',license:'termos Stability · conferir uso',origin:'https://github.com/Stability-AI/stable-audio-3'},
 {id:'ltx',app:'ritmo',name:'LTX 2.5',checkpoint:'LTX-2.5',adapter:'comfy-workflow',purpose:'tomadas por texto ou imagem',min:1,max:15,skill:'pulso-miniapp-workflows',license:'termos LTX · conferir checkpoint',origin:'https://github.com/Lightricks/LTX-2'},
 {id:'wan',app:'ritmo',name:'Wan 2.2',checkpoint:'Wan2.2',adapter:'comfy-workflow',purpose:'comparação de movimento',min:1,max:15,skill:'pulso-miniapp-workflows',license:'conferir variante e dependências',origin:'https://github.com/Wan-Video/Wan2.2'},
] as const;
export type EngineId=typeof STUDIO_ENGINES[number]['id'];
export type StudioTarget={ownerId:string;contextId:string;app:StudioApp;projectId:string;baseRevision:string};
export type StudioRequest={schema:'pulso.studio.request.v1';id:string;createdAt:string;target:StudioTarget;engine:EngineId;checkpoint:string;prompt:string;system:string;seconds:number;seed:number;variations:number;aspectRatio?:string};
export type StudioReceipt={schema:'pulso.studio.receipt.v1';requestId:string;target:StudioTarget;engine:EngineId;checkpoint:string;state:'succeeded';outputs:{name:string;sha256:string;bytes:number;mime:string}[];execution:{adapter:string;version:string;requestHash:string}};
export function assertStudioRequest(r:StudioRequest){
 const e=STUDIO_ENGINES.find(e=>e.id===r?.engine);
 if(r?.schema!=='pulso.studio.request.v1'||!e||!r.target||r.target.app!==e.app||r.checkpoint!==e.checkpoint||![r.id,r.target.ownerId,r.target.contextId,r.target.projectId,r.target.baseRevision].every(v=>typeof v==='string'&&v.length>0&&v.length<=200))throw Error('pedido ou destino inválido');
 if(typeof r.prompt!=='string'||!r.prompt.trim()||r.prompt.length>4000||typeof r.system!=='string'||r.system.length>4000||!Number.isFinite(r.seconds)||r.seconds<e.min||r.seconds>e.max||!Number.isSafeInteger(r.seed)||r.seed<0||r.seed>2147483647||!Number.isInteger(r.variations)||r.variations<1||r.variations>2)throw Error('parâmetros de geração inválidos');
 if(r.aspectRatio!==undefined&&!['16:9','9:16','1:1','4:5'].includes(r.aspectRatio))throw Error("formato inválido");
 if(r.engine==='higgsfield'&&(r.variations!==1||!Number.isInteger(r.seconds)||r.aspectRatio==='4:5'))throw Error("Higgsfield: uma tomada, duração inteira e formato 16:9, 9:16 ou 1:1");
 return e;
}
export function createStudioRequest(target:StudioTarget,engine:EngineId,prompt:string,system:string,seconds:number,seed:number,variations:number,aspectRatio?:string):StudioRequest{
 const e=STUDIO_ENGINES.find(e=>e.id===engine);if(!e)throw Error('motor inválido');
 const r:StudioRequest={schema:'pulso.studio.request.v1',id:crypto.randomUUID(),createdAt:new Date().toISOString(),target:{...target},engine,checkpoint:e.checkpoint,prompt,system,seconds,seed,variations,...(aspectRatio?{aspectRatio}:{})};assertStudioRequest(r);return r;
}
export async function studioHash(blob:Blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function verifyStudioResult(r:StudioRequest,receipt:StudioReceipt,files:File[]){
 assertStudioRequest(r);
 if(receipt?.schema!=='pulso.studio.receipt.v1'||receipt.requestId!==r.id||receipt.state!=='succeeded'||receipt.engine!==r.engine||receipt.checkpoint!==r.checkpoint||!receipt.execution||receipt.execution.requestHash!==await studioHash(new Blob([JSON.stringify(r)]))||!Object.keys(r.target).every(k=>receipt.target?.[k as keyof StudioTarget]===r.target[k as keyof StudioTarget]))throw Error('resultado de outro pedido, projeto ou revisão');
 if(!Array.isArray(receipt.outputs)||receipt.outputs.length<1||receipt.outputs.length>r.variations||files.length!==receipt.outputs.length)throw Error('pacote de resultado incompleto');
 const seen=new Set<string>();
 for(const out of receipt.outputs){
  const audio=r.target.app==='eco';
  if(typeof out.name!=='string'||out.name.length>180||/[\\/\x00-\x1f]/.test(out.name)||seen.has(out.name)||!(/^[a-f0-9]{64}$/).test(out.sha256)||!Number.isSafeInteger(out.bytes)||out.bytes<1||out.bytes>128*1024*1024||(audio?!/\.(wav|flac|mp3|ogg|m4a)$/i.test(out.name):!/\.(mp4|webm|mov)$/i.test(out.name))||!out.mime?.startsWith(audio?'audio/':'video/'))throw Error('mídia de resultado inválida');
  seen.add(out.name);const f=files.find(f=>f.name===out.name);if(!f||f.size!==out.bytes||await studioHash(f)!==out.sha256)throw Error('hash ou tamanho divergente: '+out.name);
 }
 return receipt.outputs.map(o=>({name:o.name,hash:o.sha256,blob:new Blob([files.find(f=>f.name===o.name)!],{type:o.mime})}));
}
