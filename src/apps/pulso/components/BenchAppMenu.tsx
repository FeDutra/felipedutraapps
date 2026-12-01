'use client';
import React from 'react';
import {navigatePulso} from '../lib/navigationMotion';
/** Shared left-hand application selector. Libraries remain below this stable menu. */
export function BenchAppMenu({label,value,items,onChange}:{label:string;value:string;items:{id:string;label:string}[];onChange:(id:string)=>void}){
 return <nav aria-label={label} className="bench-app-menu flex flex-col gap-1 pb-6">
  <p className="app-eyebrow">APLICATIVOS</p>
  {items.map(item=><button type="button" key={item.id} aria-current={value===item.id?'page':undefined} aria-pressed={value===item.id} className={'production-control w-full text-left '+(value===item.id?'text-white':'opacity-55')} onClick={()=>{if(value!==item.id)navigatePulso(()=>onChange(item.id));}}>{item.label.toLocaleUpperCase('pt-BR')}</button>)}
 </nav>;
}
