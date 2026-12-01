'use client';
import React,{useState} from 'react';
import type {TramaBoard,TramaItem} from '../lib/trama';
type Ready={ready:boolean;itemRevision:number;profile:string;receiptId:string;message:string};
const button='py-2 text-xs text-white/70 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed';
export function TramaPublication({item,receipts,disabled,onCheck,onPublish}:{item:TramaItem;receipts:TramaBoard['receipts'];disabled:boolean;onCheck:()=>Promise<Ready>;onPublish:(confirmation:Ready&{publishNow:boolean})=>Promise<unknown>}){
 const [ready,setReady]=useState<Ready|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const attempted=receipts.some(r=>r.kind==='postiz-publish'&&r.itemId===item.id&&r.itemRevision===item.revision);
 async function check(){setBusy(true);setReady(null);setConfirmed(false);setError('');try{setReady(await onCheck());}catch(e){setError(e instanceof Error?e.message:'não foi possível conferir');}finally{setBusy(false);}}
 async function publish(){if(!ready||!confirmed||busy||disabled)return;setBusy(true);setError('');try{await onPublish({...ready,publishNow:true});setReady(null);setConfirmed(false);}catch(e){setReady(null);setConfirmed(false);setError(e instanceof Error?e.message:'resultado não confirmado');}finally{setBusy(false);}}
 return <section aria-label="publicação real" className="py-6 space-y-4">
 <h3 className="text-lg font-light">publicar no Instagram</h3>
 <p className="text-xs text-white/50 leading-6">1. salve e aprove o conteúdo · 2. prepare o rascunho · 3. confira texto, imagem e perfil · 4. confirme a publicação</p>
 {attempted?<p className="text-xs text-white/60">esta revisão já foi enviada ao publicador. Confira o recibo abaixo, sem repetir o envio.</p>:<>
 <button className={button} disabled={disabled||busy} onClick={()=>void check()}>verificar publicação real</button>
 {ready&&<><p className="text-xs text-emerald-100/80">{ready.message}</p><label className="flex gap-3 items-start text-sm leading-6"><input type="checkbox" className="mt-1" checked={confirmed} disabled={disabled||busy} onChange={e=>setConfirmed(e.target.checked)}/><span>confirmo publicar agora “{item.title}”, revisão {ready.itemRevision}, em @{ready.profile}. A imagem e a legenda ficarão públicas.</span></label><button className={button+' !text-white'} disabled={disabled||busy||!confirmed} onClick={()=>void publish()}>publicar agora em @{ready.profile}</button></>}
 </>}
 {busy&&<p role="status" className="text-xs text-white/50">conferindo o publicador…</p>}
 {error&&<p role="alert" className="text-xs text-amber-100/80 leading-6">{error}</p>}
 </section>;
}
