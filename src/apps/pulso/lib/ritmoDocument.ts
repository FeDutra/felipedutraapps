import type {RitmoAsset} from './ritmo';
export const RITMO_TICKS=254016000000;
export type NativeClip={id:number;item:number;name:string;start:number;duration:number;source_in:number;speed:number;reverse?:boolean;enabled?:boolean;gain_db?:number;effects?:unknown[]};
export type NativeTrack={id:number;name:string;kind:string;items:NativeClip[];enabled?:boolean;muted?:boolean;volume_db?:number};
export type NativeSequence={settings:{width:number;height:number;frame_rate:{num:number;den:number}};video_tracks:NativeTrack[];audio_tracks:NativeTrack[]};
export type NativeItem={id:number;name:string;kind:{Sequence?:NativeSequence;Media?:{media:{File?:{path:string};Generator?:unknown};info?:{duration?:number;kind?:string}}}};
export type RitmoDocument={format:string;schema_version:number;generator?:string;project:{name:string;root:unknown;items:Record<string,NativeItem>;next_id:number};view?:{open_sequences?:number[];active_sequence?:number;playheads?:Record<string,number>}};
export function parseRitmoDocument(input:string):RitmoDocument{
 const d=JSON.parse(input) as RitmoDocument;if(d?.format!=='filmcraft.project'||d.schema_version!==17||!d.project?.items||typeof d.project.name!=='string')throw Error('Projeto nativo inválido ou de versão não suportada.');
 for(const i of Object.values(d.project.items)){const s=i.kind?.Sequence;if(s)for(const t of [...s.video_tracks,...s.audio_tracks])for(const c of t.items)if(![c.start,c.duration,c.source_in].every(v=>Number.isSafeInteger(v)&&v>=0)||c.duration===0)throw Error('A timeline contém tempos inválidos.');}
 if(!Object.values(d.project.items).some(i=>i.kind?.Sequence))throw Error('Este projeto não contém uma sequência.');return d;
}
export function activeRitmoSequence(d:RitmoDocument){const id=d.view?.active_sequence;const item=(id&&d.project.items[String(id)])||Object.values(d.project.items).find(i=>i.kind?.Sequence);if(!item?.kind.Sequence)throw Error('Sequência ativa ausente.');return {id:item.id,name:item.name,...item.kind.Sequence};}
export function ritmoDuration(d:RitmoDocument){const s=activeRitmoSequence(d);return Math.max(0,...[...s.video_tracks,...s.audio_tracks].flatMap(t=>t.items.map(c=>(c.start+c.duration)/RITMO_TICKS)));}
export function ritmoMediaName(item:NativeItem|undefined){const p=item?.kind.Media?.media.File?.path;return p?.split(/[\\/]/).pop()||null;}
export function validateRitmoMedia(d:RitmoDocument,assets:RitmoAsset[]){const present=new Set(assets.map(a=>a.name));const missing=Object.values(d.project.items).map(i=>ritmoMediaName(i)).filter((n):n is string=>!!n&&!present.has(n));if(missing.length)throw Error('Mídias ausentes: '+missing.join(', ')+'. O projeto não será apresentado como pronto.');}
export function ritmoClipAt(track:NativeTrack,seconds:number){const t=seconds*RITMO_TICKS;return track.items.find(c=>c.enabled!==false&&t>=c.start&&t<c.start+c.duration);}
export function ritmoTimecode(seconds:number,fps=24){const frames=Math.max(0,Math.round(seconds*fps)),f=frames%Math.round(fps),s=Math.floor(frames/fps);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60,f].map(v=>String(v).padStart(2,'0')).join(':');}
export async function ritmoWavPeaks(blob:Blob,buckets=80):Promise<number[]>{
 const buffer=await blob.arrayBuffer(),v=new DataView(buffer);if(v.byteLength<44)return [];
 const text=(at:number,n:number)=>String.fromCharCode(...new Uint8Array(buffer,at,n));if(text(0,4)!=='RIFF'||text(8,4)!=='WAVE')return [];
 let format=0,channels=0,bits=0,offset=0,bytes=0;
 for(let p=12;p+8<=v.byteLength;){const size=v.getUint32(p+4,true),kind=text(p,4);if(p+8+size>v.byteLength)return [];if(kind==='fmt '&&size>=16){format=v.getUint16(p+8,true);channels=v.getUint16(p+10,true);bits=v.getUint16(p+22,true);}if(kind==='data'){offset=p+8;bytes=size;}p+=8+size+(size%2);}
 if(!channels||!bytes||!((format===1&&bits===16)||(format===3&&bits===32)))return [];
 const width=bits/8,frameBytes=width*channels,frames=Math.floor(bytes/frameBytes),peaks=[];
 for(let bucket=0;bucket<buckets;bucket++){const start=Math.floor(bucket*frames/buckets),end=Math.floor((bucket+1)*frames/buckets);let peak=0;for(let frame=start;frame<end;frame+=Math.max(1,Math.floor((end-start)/100))){const at=offset+frame*frameBytes,value=format===3?v.getFloat32(at,true):v.getInt16(at,true)/32768;peak=Math.max(peak,Number.isFinite(value)?Math.abs(value):0);}peaks.push(Math.min(1,peak));}return peaks;
}
