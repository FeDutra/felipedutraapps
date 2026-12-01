import {workbenchFetch} from '@/apps/pulso/services/workbenchTransport';

/** Local STT is a capability, not a prerequisite for a desktop conversation. */
export async function transcribeAudio(blob:Blob,native:boolean,onFallback?:(reason:string)=>void):Promise<Response>{
 const request:RequestInit={method:'POST',headers:{'Content-Type':blob.type||'audio/webm'},body:blob};
 if(native){
  try{
   const local=(await import('@tauri-apps/plugin-http')).fetch;
   const health=await local('http://127.0.0.1:14323/health',{signal:AbortSignal.timeout(1500)});
   if(health.ok){
    const response=await local('http://127.0.0.1:14323/transcribe',{...request,signal:AbortSignal.timeout(90000)});
    if(response.ok)return response;
   }
   onFallback?.('local_unavailable');
  }catch{onFallback?.('local_unreachable');}
 }
 return workbenchFetch('/api/pulso/transcribe',{...request,signal:AbortSignal.timeout(175000)});
}
