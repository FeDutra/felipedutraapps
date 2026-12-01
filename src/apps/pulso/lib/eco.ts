export type EcoScope={ownerId:string;contextId:string};
export type EcoMedia={id:string;name:string;blob:Blob};
export type EcoClip={id:string;mediaId:string;start:number;offset:number;duration:number;gainDb:number;muted:boolean};
export type EcoRevision={id:string;at:string;name:string;direction:string;system:string;session?:Blob;media:EcoMedia[];arrangement?:EcoClip[];generationRequestIds?:string[]};
export type EcoProject={id:string;folderId:string;revision:EcoRevision;history:EcoRevision[]};
export type EcoBook={folders:{id:string;name:string}[];projects:EcoProject[]};
export const ecoKey=(scope:EcoScope)=>JSON.stringify(['eco-v1',scope.ownerId,scope.contextId]);
export const emptyEcoBook=():EcoBook=>({folders:[{id:'drafts',name:'rascunhos'}],projects:[]});
export function inspectEcoSession(value:unknown){
 if(!value||typeof value!=='object')throw Error('sessão SoundCraft inválida');
 const s=value as {format_version?:number;sample_rate?:number;tracks?:unknown[];name?:string;sources?:unknown[]};
 if(s.format_version!==1||!Number.isFinite(s.sample_rate)||s.sample_rate!<=0||!Array.isArray(s.tracks)||s.tracks.length>512)throw Error('formato de sessão não suportado');
 const tracks=s.tracks.map(v=>{const t=v as {name?:string;kind?:string;playlists?:{clips?:{start?:number;length?:number}[]}[];active_playlist?:number};return {name:String(t.name||'faixa'),kind:String(t.kind||''),clips:(t.playlists?.[t.active_playlist||0]?.clips||[]).map(c=>({start:Number(c.start)||0,length:Math.max(0,Number(c.length)||0)}))};});
 return {name:String(s.name||'sessão'),sampleRate:s.sample_rate!,tracks,sources:Array.isArray(s.sources)?s.sources.length:0,duration:Math.max(0,...tracks.flatMap(t=>t.clips.map(c=>(c.start+c.length)/s.sample_rate!)))};
}
