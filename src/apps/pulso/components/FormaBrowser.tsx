'use client';
import {useManagedPreview} from './useManagedPreview';
import React,{useEffect,useRef,useState} from 'react';
import {MiniappFolderGrid} from './MiniappFolderGrid';
import {sandboxedPage} from '../lib/miniappReview';

export type FormaMode='static'|'web';
export type FormaFolder={id:string;name:string;mode:FormaMode;demo:boolean};
export const FORMA_FOLDERS:FormaFolder[]=[
 {id:'mena',name:'MENA',mode:'static',demo:false},
 {id:'ensaio',name:'estudo editorial',mode:'static',demo:true},
 {id:'web-study',name:'estúdio web',mode:'web',demo:true},
];
export const formaAction='bg-transparent border-none p-0 text-xs font-light tracking-wider text-white/70 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60 focus-visible:outline-offset-4';
export function FormaThumbnail({url,html,title}:{url?:string;html?:string;title:string}){
 const preview=useManagedPreview(html?undefined:url);
 const frame=useRef<HTMLDivElement>(null);const [scale,setScale]=useState(0.15);
 useEffect(()=>{const el=frame.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setScale(entry.contentRect.width/1280));observer.observe(el);return ()=>observer.disconnect();},[]);
 return <div ref={frame} className="relative aspect-video overflow-hidden bg-white/[0.025] border border-white/[0.07]" aria-hidden="true">
  <iframe title={title+' · miniatura'} tabIndex={-1} loading="lazy" sandbox="" referrerPolicy="no-referrer" src={preview?.url||undefined} srcDoc={html?sandboxedPage(html):undefined} style={{width:1280,height:720,transform:`scale(${scale})`,transformOrigin:'top left',pointerEvents:'none',border:0}} />
 </div>;
}
export function FormaTabs({mode,onChange}:{mode:FormaMode;onChange:(mode:FormaMode)=>void}){
 return <><select className="bench-mobile-select" aria-label="tipo de trabalho" value={mode} onChange={e=>onChange(e.target.value as FormaMode)}><option value="static">ESTÁTICO</option><option value="web">WEB</option></select><div role="tablist" aria-label="tipo de trabalho" className="bench-top-menu uppercase shrink-0">
  {(['static','web'] as const).map(m=><button key={m} id={'forma-tab-'+m} role="tab" aria-controls="forma-browser-content" aria-selected={mode===m} tabIndex={mode===m?0:-1} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'static':e.key==='End'?'web':m==='static'?'web':'static';onChange(next);document.getElementById('forma-tab-'+next)?.focus();}}} onClick={()=>onChange(m)} className={'pb-4 text-xs tracking-[0.18em] border-b transition-colors '+(mode===m?'text-white border-white/70':'text-white/40 border-transparent hover:text-white/80')}>{m==='static'?'ESTÁTICO':'WEB'}</button>)}
 </div></>;
}
export function FormaFolderGrid({folders,onOpen,onNew}:{folders:FormaFolder[];onOpen:(folder:FormaFolder)=>void;onNew:()=>void}){
 return <MiniappFolderGrid folders={folders.map(f=>({...f,description:f.demo?'teste de navegação':'projeto conectado'}))} onOpen={onOpen} onNew={onNew}/>;
}
export function formaStudyHtml(mode:FormaMode,index:number){
 const titles=mode==='web'?['um lugar para ideias.','o que fazemos.','vamos conversar.']:['forma e silêncio.','matéria em movimento.','outra perspectiva.'];
 return `<style>*{box-sizing:border-box}body{margin:0;background:#15161a;color:#efece4;font-family:Arial,sans-serif;width:1280px;height:720px;padding:64px}header{display:flex;justify-content:space-between;font-size:14px;letter-spacing:3px;border-bottom:1px solid #ffffff25;padding-bottom:24px}.layout{display:grid;grid-template-columns:1.2fr 1fr;gap:60px;align-items:center;height:530px}h1{font-weight:300;font-size:90px;line-height:1.05;letter-spacing:-4px;margin:24px 0}p{font-size:19px;color:#aaa;line-height:1.6}.shape{height:370px;border:1px solid #c4bca655;background:linear-gradient(${index*60+30}deg,#647c7855,#d5b3a61a);border-radius:${mode==='web'?'180px 180px 0 0':'0'};display:grid;place-items:center}.shape span{width:170px;height:170px;border:1px solid #e5dfcf99;transform:rotate(${index*20+30}deg)}small{color:#b6b3aa;font-size:13px;letter-spacing:2px}</style><header><span>◇ ESTUDO ${mode==='web'?'WEB':'EDITORIAL'}</span><span>EXEMPLO · SEM CONEXÃO AO MOTOR</span></header><div class="layout"><div><small>0${index+1} / EXPLORAÇÃO</small><h1>${titles[index]}</h1><p>conteúdo de teste para experimentar a organização e a revisão visual da FORMA.</p></div><div class="shape"><span></span></div></div>`;
}
