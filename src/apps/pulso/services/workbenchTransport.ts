import {getClientProfile} from '../lib/clientProfiles';
import {authService} from '@/shared/services/authService';
const base=process.env.NODE_ENV==='development'?'':(process.env.NEXT_PUBLIC_PULSO_WORKBENCH_ORIGIN??'https://72-62-105-195.nip.io/pulso-runtime');
const routes=/^\/api\/(?:miniapps(?:\/|$)|pulso\/(?:runtime-requests|client-profiles|client-sessions|verbo-documents|self-care|self-engines|eixo|trama|vinculo|mail-connections|personal-whatsapp|lastro|presence\/knowledge|work-intake|transcribe)(?:\/|\?|$))/;
export function workbenchURL(path:string):string{return path.startsWith('/')&&routes.test(path)?base+path:path;}
/** Authenticate only our managed paths. Never send a Firebase token to a third-party URL. */
export async function workbenchFetch(input:RequestInfo|URL,init?:RequestInit):Promise<Response>{
 const raw=typeof input==='string'?input:input instanceof URL?input.href:input.url;
 let path=raw;
 if(base&&raw.startsWith(base+'/api/'))path=raw.slice(base.length);
 if(!path.startsWith('/')||!routes.test(path))return globalThis.fetch(input,init);
 const headers=new Headers(input instanceof Request?input.headers:undefined);new Headers(init?.headers).forEach((v,k)=>headers.set(k,v));
 headers.set('X-Pulso-Client-Profile',getClientProfile().id);
 const scopedFile=path.startsWith('/api/miniapps/studio-library/files/')&&new URL(path,'https://runtime.local').searchParams.has('access');
 if(scopedFile)headers.delete('Authorization');else{const user=await authService.ensurePulsoAuthReady();headers.set('Authorization','Bearer '+await user.getIdToken());}
 const target=input instanceof Request?new Request(workbenchURL(path),input):workbenchURL(path);
 // Keep the private portal session on same-origin requests; never send its cookies cross-origin.
 return globalThis.fetch(target,{...init,headers,credentials:'same-origin',referrerPolicy:'no-referrer'});
}
