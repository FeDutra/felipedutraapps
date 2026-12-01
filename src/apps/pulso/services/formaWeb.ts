import {workbenchFetch as fetch} from '@/apps/pulso/services/workbenchTransport';
import {authService} from '../../../shared/services/authService';
export type WebProject={id:string;name:string;type:string};
export type WebDocument=WebProject&{version:string;previewBase?:string;files:Record<string,string>};
export async function formaWeb(contextId:string,input:Record<string,unknown>){const u=await authService.ensurePulsoAuthReady();const token=await u.getIdToken();const response=await fetch('/api/miniapps/forma-web',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({...input,contextId})});const data=await response.json();if(!response.ok)throw Error(data.error||'Open Design indisponível');return data;}
