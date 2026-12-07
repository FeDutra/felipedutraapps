'use client';
import React from 'react';
import {createPortal} from 'react-dom';
import {motion,useReducedMotion} from 'framer-motion';
/** Full-screen MESA lens. Only content intercepts clicks; margins dismiss. */
export function ContextGlass({label,onClose,children,wide=false,surfaceClassName=''}:{label:string;onClose:()=>void;children:React.ReactNode;wide?:boolean;surfaceClassName?:string}){
 const reduced=useReducedMotion();const root=React.useRef<HTMLDivElement>(null);
 React.useEffect(()=>{const previous=document.activeElement as HTMLElement|null;root.current?.focus();return()=>{if(previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 if(typeof document==='undefined')return null;
 return createPortal(<motion.div ref={root} tabIndex={-1} data-context-glass="v3" style={{backdropFilter:"blur(24px)",WebkitBackdropFilter:"blur(24px)"}} className={"pulso-surface-glass pulso-glass-screen pulso-context-lens fixed inset-0 z-[150] flex items-center justify-center p-5 outline-none "+surfaceClassName} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.35}} onClick={e=>{if(e.target===e.currentTarget)onClose();}} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}if(e.key==='Tab'){const nodes=Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],summary,[contenteditable=true]')||[]).filter(n=>n.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===root.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===root.current)){e.preventDefault();first?.focus();}}}}>
 <section role="dialog" aria-modal="true" aria-label={label} className={'relative z-10 w-full '+(wide?'max-w-5xl':'max-w-2xl')+' max-h-[90dvh] overflow-y-auto px-3 md:px-8 py-5 text-inherit'} onClick={e=>e.stopPropagation()}>{children}</section>
 </motion.div>,document.body);
}
