'use client';

import React from 'react';
import {Minus,Plus,RotateCcw} from 'lucide-react';

/** One image, one viewport. Zoom/pan never navigate the chat or browser. */
export function ImagePreview({url,name}:{url:string;name:string}) {
  const [zoom,setZoom]=React.useState(1);
  const [pan,setPan]=React.useState({x:0,y:0});
  const [failed,setFailed]=React.useState(false);
  const [loaded,setLoaded]=React.useState(false);
  const image=React.useRef<HTMLImageElement>(null);
  const points=React.useRef(new Map<number,{x:number;y:number}>());
  const gesture=React.useRef<{distance:number;zoom:number}|null>(null);
  const clamp=(value:number)=>Math.min(6,Math.max(1,value));
  const changeZoom=(value:number)=>{const next=clamp(value);setZoom(next);if(next===1)setPan({x:0,y:0});};
  // The parent key resets a different file. A fetched blob replacing this
  // file's remote URL must not erase an in-progress zoom or drag.
  React.useEffect(()=>{setFailed(false);setLoaded(Boolean(image.current?.complete&&image.current?.naturalWidth));},[url]);
  return <div className="flex h-full min-h-0 w-full flex-col" data-image-preview data-image-loaded={loaded} data-image-zoom={zoom}>
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" style={{touchAction:'none',cursor:zoom>1?'grab':'zoom-in'}}
      onDoubleClick={event=>{if(!loaded)return;event.preventDefault();changeZoom(zoom===1?2:1);}}
      onWheel={event=>{if(!loaded)return;event.stopPropagation();changeZoom(zoom*(event.deltaY<0?1.15:1/1.15));}}
      onPointerDown={event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.current.size===2){const [a,b]=[...points.current.values()];gesture.current={distance:Math.hypot(a.x-b.x,a.y-b.y),zoom};}}}
      onPointerMove={event=>{const previous=points.current.get(event.pointerId);if(!previous)return;points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.current.size===2&&gesture.current){const[a,b]=[...points.current.values()];changeZoom(gesture.current.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,gesture.current.distance));}else if(zoom>1){const dx=event.clientX-previous.x,dy=event.clientY-previous.y;const limitX=event.currentTarget.clientWidth*(zoom-1)/2,limitY=event.currentTarget.clientHeight*(zoom-1)/2;setPan(p=>({x:Math.max(-limitX,Math.min(limitX,p.x+dx)),y:Math.max(-limitY,Math.min(limitY,p.y+dy))}));}}}
      onPointerUp={event=>{points.current.delete(event.pointerId);gesture.current=null;}}
      onPointerCancel={event=>{points.current.delete(event.pointerId);gesture.current=null;}}
      onLostPointerCapture={event=>{points.current.delete(event.pointerId);gesture.current=null;}}>
      {!failed&&!loaded&&<p role="status" className="absolute text-sm opacity-60">carregando imagem…</p>}
      {failed?<p role="alert" className="text-sm">não foi possível exibir a imagem</p>:<img ref={image} src={url} alt={name} draggable={false} onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)} className="h-full w-full select-none object-contain" style={{transform:`translate(${pan.x}px, ${pan.y}px) scale(${zoom})`}}/>}
    </div>
    <nav aria-label="zoom da imagem" className="flex shrink-0 items-center justify-center gap-3 text-xs">
      <button type="button" aria-label="diminuir imagem" disabled={!loaded||zoom<=1} onClick={()=>changeZoom(zoom/1.5)} className="flex min-h-11 min-w-11 items-center justify-center disabled:opacity-30"><Minus size={18}/></button>
      <span className="min-w-12 text-center" aria-live="polite">{Math.round(zoom*100)}%</span>
      <button type="button" aria-label="ampliar imagem" disabled={!loaded||zoom>=6} onClick={()=>changeZoom(zoom*1.5)} className="flex min-h-11 min-w-11 items-center justify-center disabled:opacity-30"><Plus size={18}/></button>
      <button type="button" aria-label="ajustar imagem à tela" onClick={()=>changeZoom(1)} className="flex min-h-11 min-w-11 items-center justify-center"><RotateCcw size={16}/></button>
    </nav>
  </div>;
}
