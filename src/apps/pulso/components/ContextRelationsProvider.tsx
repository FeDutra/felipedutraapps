'use client';
import {profileStorageKey} from '../lib/clientProfiles';
import React,{createContext,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import {authService} from '@/shared/services/authService';
import {emptyGraph,graphKey,parseGraph,type ContextGraph} from '../lib/contextRelations';
type Store={graph:ContextGraph;ready:boolean;error:string;update:(change:(g:ContextGraph)=>ContextGraph)=>boolean};
const Context=createContext<Store>({graph:emptyGraph(),ready:false,error:'',update:()=>false});
export const useContextRelations=()=>useContext(Context);
export function ContextRelationsProvider({children}:{children:React.ReactNode}){
 const[owner,setOwner]=useState(''),[graph,setGraph]=useState(emptyGraph),[error,setError]=useState(''),[ready,setReady]=useState(false);
 useEffect(()=>authService.onAuthStateChange(user=>{setOwner(user?.uid||'');setGraph(emptyGraph());setReady(false);setError('');if(!user)return;try{setGraph(parseGraph(localStorage.getItem(profileStorageKey(graphKey(user.uid)))));setReady(true);}catch(e){setError(e instanceof Error?e.message:'falha ao ler vínculos');}}),[]);
 useEffect(()=>{const listener=(e:StorageEvent)=>{if(e.key!==profileStorageKey(graphKey(owner)))return;try{setGraph(parseGraph(e.newValue));setError('');setReady(true);}catch{setReady(false);setError('não foi possível ler os vínculos desta conta');}};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener);},[owner]);
 const update=useCallback((change:(g:ContextGraph)=>ContextGraph)=>{if(!owner||!ready||authService.getCurrentUser()?.uid!==owner)return false;try{const next=change(parseGraph(localStorage.getItem(profileStorageKey(graphKey(owner)))));const value=JSON.stringify(next);localStorage.setItem(profileStorageKey(graphKey(owner)),value);if(localStorage.getItem(profileStorageKey(graphKey(owner)))!==value)throw Error('falha de armazenamento');setGraph(next);setError('');return true;}catch(e){setError((e instanceof Error?e.message:'não foi possível salvar')+' · mantenha este painel aberto');return false;}},[owner,ready]);
 const value=useMemo(()=>({graph,ready,error,update}),[graph,ready,error,update]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
