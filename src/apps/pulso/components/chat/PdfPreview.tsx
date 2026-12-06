'use client';
import React from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';

/** One bounded page in a worker; no browser PDF plugin, iframe or new tab. */
export function PdfPreview({file,name}:{file:File;name:string}) {
  const canvas=React.useRef<HTMLCanvasElement>(null);
  const worker=React.useRef<Worker|null>(null);
  const [pages,setPages]=React.useState(0);
  const [page,setPage]=React.useState(1);
  const [busy,setBusy]=React.useState(true);
  const [error,setError]=React.useState('');
  const [text,setText]=React.useState('');
  React.useEffect(()=>{
    let cancelled=false;
    const next=new Worker('/vendor/pdf-preview-worker.js',{type:'module'});
    worker.current=next;
    next.onmessage=({data})=>{
      if(cancelled)return;
      if(data.type==='ready'){setPages(data.pages);}
      if(data.type==='error'){setBusy(false);setError(data.message);}
      if(data.type==='page'){
        const target=canvas.current;
        if(target){target.width=data.width;target.height=data.height;target.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(data.rgba),data.width,data.height),0,0);target.dataset.pdfPage=String(data.page);}
        setText(data.text);setBusy(false);
      }
    };
    next.onerror=()=>{if(!cancelled){setError('não foi possível carregar a prévia');setBusy(false);}};
    void file.arrayBuffer().then(bytes=>{if(!cancelled)next.postMessage({type:'open',bytes},[bytes]);});
    return()=>{cancelled=true;next.terminate();worker.current=null;};
  },[file]);
  React.useEffect(()=>{
    if(!pages)return;
    setBusy(true);
    worker.current?.postMessage({type:'render',page,width:Math.min(1600,Math.round(window.innerWidth*Math.min(2,window.devicePixelRatio||1)))});
  },[page,pages]);
  return <div className="flex h-full min-h-0 w-full flex-col items-center">
    <div className="flex min-h-11 shrink-0 items-center gap-4 text-xs">
      <button type="button" aria-label="página anterior" disabled={page<=1||busy} className="min-h-11 min-w-11 disabled:opacity-25" onClick={()=>setPage(p=>p-1)}><ChevronLeft size={18}/></button>
      <span data-pdf-pages={pages} aria-live="polite">{pages?`página ${page} de ${pages}`:'carregando pdf'}</span>
      <button type="button" aria-label="próxima página" disabled={page>=pages||busy} className="min-h-11 min-w-11 disabled:opacity-25" onClick={()=>setPage(p=>p+1)}><ChevronRight size={18}/></button>
    </div>
    {error?<p role="alert" className="p-6 text-sm">{error}. o original continua disponível para salvar.</p>:<div className="relative min-h-0 w-full flex-1 overflow-auto overscroll-contain text-center">
      {busy&&<p role="status" className="absolute inset-x-0 top-2 text-xs">carregando página…</p>}
      <canvas ref={canvas} aria-label={`${name} · página ${page}`} className="mx-auto h-auto max-w-full bg-white" style={{opacity:busy?.35:1}}/>
      <p className="sr-only">{text}</p>
    </div>}
  </div>;
}
