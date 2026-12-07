'use client';
import React,{useState} from 'react';
import {FileText,Receipt,Mic,SlidersHorizontal} from 'lucide-react';
import styles from './PrumoToolMenu.module.css';
export type PrumoTool='records'|'fiscal'|'meetings'|'setup';
const tools=[
 {id:'records',label:'documentos',description:'contratos e registros',Icon:FileText},
 {id:'fiscal',label:'fiscal simulado',description:'ensaios sem emissão',Icon:Receipt},
 {id:'meetings',label:'reuniões',description:'gravações e atas',Icon:Mic},
 {id:'setup',label:'conexões',description:'serviços e contas',Icon:SlidersHorizontal},
] as const;
/** A visible instrument family, not a nested selector; each owns a real workspace. */
export function PrumoToolMenu({value,onChange}:{value:PrumoTool;onChange:(tool:PrumoTool)=>Promise<boolean>}){
 const[busy,setBusy]=useState(false);
 async function choose(tool:PrumoTool){if(busy||tool===value)return;setBusy(true);try{await onChange(tool);}finally{setBusy(false);}}
 return <nav className={styles.root} aria-label="aplicativos PRUMO" aria-busy={busy}>{tools.map(({id,label,description,Icon})=><button type="button" key={id} className={styles.tool} disabled={busy} aria-label={label+' PRUMO'} aria-pressed={value===id} onClick={()=>void choose(id)}><Icon size={17} strokeWidth={1.4}/><span className={styles.caption}><span>{label}</span><small>{description}</small></span></button>)}</nav>;
}
