'use client';
import React from 'react';
import {Folder,FolderPlus,ArrowUpRight} from 'lucide-react';
import type {MiniappFolder} from '../lib/miniappShell';
export function MiniappFolderGrid<T extends MiniappFolder>({folders,onOpen,onNew}:{folders:T[];onOpen:(folder:T)=>void;onNew:()=>void}){
 return <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,160px))] gap-4">
  {folders.map(folder=><button key={folder.id} className="group relative aspect-square border border-white/[0.09] rounded-sm bg-white/[0.025] backdrop-blur-xl hover:bg-white/[0.055] hover:border-white/25 transition-colors p-4 flex flex-col text-left justify-between focus-visible:outline focus-visible:outline-white/60" onClick={()=>onOpen(folder)}>
   <Folder strokeWidth={0.8} className="w-8 h-8 text-white/55 group-hover:text-white/85" aria-hidden="true"/>
   <span><span className="block text-sm tracking-wide">{folder.name}</span><span className="block text-[10px] text-white/40 mt-2">{folder.description||'projetos'}{typeof folder.count==='number'?' · '+folder.count:''}<ArrowUpRight className="inline w-3 h-3 ml-1"/></span></span>
  </button>)}
  <button onClick={onNew} className="aspect-square border border-dashed border-white/15 rounded-sm hover:bg-white/[0.025] text-white/45 hover:text-white/80 transition-colors p-4 text-left flex flex-col justify-between"><FolderPlus strokeWidth={0.8} className="w-8 h-8"/><span className="text-xs">[ nova pasta ]</span></button>
 </div>;
}
