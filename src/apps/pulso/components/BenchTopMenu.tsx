'use client';
import React from 'react';
import {navigatePulso} from '../lib/navigationMotion';
/** One placement and interaction contract for every workbench's own views. */
export function BenchTopMenu({label,value,items,onChange}:{label:string;value:string;items:{id:string;label:string;icon?:React.ComponentType<{size?:number}>}[];onChange:(id:string)=>void}){
 return <nav role="tablist" aria-label={label} className="bench-top-menu">{items.map(({id,label:caption,icon:Icon})=><button type="button" role="tab" key={id} aria-selected={value===id} tabIndex={value===id?0:-1} onKeyDown={e=>{const current=items.findIndex(item=>item.id===id);const index=e.key==='ArrowRight'?(current+1)%items.length:e.key==='ArrowLeft'?(current-1+items.length)%items.length:e.key==='Home'?0:e.key==='End'?items.length-1:-1;if(index<0)return;e.preventDefault();const buttons=e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');buttons?.[index]?.focus();if(items[index].id!==value)navigatePulso(()=>onChange(items[index].id));}} onClick={()=>{if(value!==id)navigatePulso(()=>onChange(id));}}>{Icon&&<Icon size={14}/>}<span>{caption.toLocaleUpperCase('pt-BR')}</span></button>)}</nav>;
}
