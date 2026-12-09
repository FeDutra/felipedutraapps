import type {BusinessDna} from './businessDna';
import type {AmbienteId} from './ambientes';
export type ClientProfile={id:string;name:string;businessName:string;kind:'owner'|'client';ambienteIds:AmbienteId[];revision:number;modelBindings?:{provider:string;authProfileId:string;modelIds:string[]}[];businessDna?:BusinessDna;setup:{business:string;voice:string;people:string;objective:string;sourceNotes:string};sources:{label:string;url:string}[];contextIds:string[];areaIds:string[];linkedContextIds:string[];linkedProjectIds:string[];capabilities:'all'|'read'|'edit';access:'owner-pilot'|'member-pilot';accessRole?:'owner'|'editor'|'viewer';runtimeAccess?:'owner'|'blocked'|'trusted-pilot';trustedPilot?:boolean};
export const OWNER_PROFILE:ClientProfile={id:'fe',name:'FE',businessName:'Felipe Dutra',kind:'owner',ambienteIds:['business','studio','self','home','out'],revision:1,setup:{business:'',voice:'',people:'',objective:'',sourceNotes:''},sources:[],contextIds:[],areaIds:[],linkedContextIds:[],linkedProjectIds:[],capabilities:'all',access:'owner-pilot',accessRole:'owner',runtimeAccess:'owner'};
// Set only by the authenticated profile boundary before mounting LIVE. Not an auth boundary.
let active:ClientProfile=OWNER_PROFILE;
export function getClientProfile(){return active;}
export function setClientProfile(profile:ClientProfile){active=profile;}
export function profileStorageKey(key:string){return active.kind==='owner'?key:`pulso:profile:${active.id}:${key}`;}
export function contextInClientProfile(contextId:unknown,profile=active):boolean{
 if(typeof contextId!=='string')return false;
 return profile.kind==='owner'?!contextId.startsWith('client_'):profile.contextIds.includes(contextId)||contextId.startsWith(`client_${profile.id}_`);
}
export function recordInClientProfile(record:{profileId?:unknown;contextId?:unknown;id?:unknown;areaId?:unknown;areaRef?:unknown},profile=active){
 if(record.profileId)return record.profileId===profile.id;
 if(profile.kind==='owner')return !String(record.id||record.contextId||'').startsWith('client_');
 if(record.contextId&&contextInClientProfile(record.contextId,profile))return true;
 return profile.areaIds.includes(String(record.areaRef||record.areaId||record.id||''));
}
export function clientProfileContext(profile=active){return {id:profile.id,name:profile.name,businessName:profile.businessName,ambienteIds:profile.ambienteIds,access:profile.access,accessRole:profile.accessRole||'owner',runtimeAccess:profile.runtimeAccess||'owner',capabilities:profile.capabilities,setup:profile.setup,businessDna:profile.businessDna,sources:profile.sources,dataPolicy:'Somente contexto e fontes explicitamente vinculados a este perfil. Capacidade comum não autoriza dados, contas ou credenciais de outros perfis.'};}

/** Server-projected pilot capability; never a source of authorization. */
export function trustedMemberProfile(profile=active){return profile.access==='member-pilot'&&profile.trustedPilot===true&&profile.runtimeAccess==='trusted-pilot';}
