import type {Graph} from './chatbotxGraph.cjs';
import {authService} from '@/shared/services/authService';
export type ChatbotxMessage={nodeId:string;stepId:string;text:string};
export type ChatbotxFlow={id:string;name:string;contextId:string;workspaceId:string;revision:string;active:boolean;published:boolean;draftVersionId:string;messages:ChatbotxMessage[];graph:Graph|null;nodeCount:number;edgeCount:number;source:string};
export type ChatbotxTarget={flowId:string;contextId:string;revision?:string;nonce?:string};
export async function chatbotxRequest<T>(input:Record<string,unknown>):Promise<T>{const u=await authService.ensurePulsoAuthReady();const r=await fetch('/api/pulso/vinculo/chatbotx',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+await u.getIdToken()},body:JSON.stringify(input),signal:AbortSignal.timeout(90000)});const d=await r.json();if(!r.ok)throw Error(d.error||'motor indisponível');if(authService.getCurrentUser()?.uid!==u.uid)throw Error('a conta mudou');return d;}
export const CHATBOTX_DELIVERY_PATTERN=/<pulso-chatbotx\s+context-id="([a-zA-Z0-9_-]{1,120})"\s+flow-id="(\d{1,24})"(?:\s+revision="([a-f0-9]{64})")?\s*\/>/g;
export function chatbotxTargets(text:string):ChatbotxTarget[]{return [...text.matchAll(CHATBOTX_DELIVERY_PATTERN)].map(m=>({contextId:m[1],flowId:m[2],revision:m[3]}));}
