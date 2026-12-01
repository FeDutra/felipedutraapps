'use client';
import {useEffect,useState} from 'react';
import {workbenchFetch} from '../services/workbenchTransport';
/** Private iframe content is fetched with session auth; no token is placed in its URL. */
export function useManagedPreview(url?:string){
 const [result,setResult]=useState<{source:string;url:string;error?:boolean}|null>(null);
 useEffect(()=>{
  if(!url||!url.startsWith('/api/miniapps/'))return;
  const controller=new AbortController();let objectURL='';let active=true;
  void workbenchFetch(url,{signal:controller.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('preview_unavailable');const blob=await r.blob();if(!active)return;objectURL=URL.createObjectURL(blob);setResult({source:url,url:objectURL});}).catch(()=>{if(active)setResult({source:url,url:'',error:true});});
  return()=>{active=false;controller.abort();if(objectURL)URL.revokeObjectURL(objectURL);};
 },[url]);
 return url?.startsWith('/api/miniapps/')?(result?.source===url?result:null):{source:url||'',url:url||''};
}
