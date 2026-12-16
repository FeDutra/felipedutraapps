import type {BusinessDna} from './businessDna';
import type {AmbienteId} from './ambientes';
import {PERSONAL_SHARED_OWNER_AMBIENTES,personalEnvironmentScope,recordAmbientes} from './personalProfileScope';
export type ClientProfile={id:string;name:string;businessName:string;kind:'owner'|'client'|'personal';primaryEmail?:string;primaryUid?:string;ambienteIds:AmbienteId[];privateAmbienteIds?:AmbienteId[];sharedOwnerAmbienteIds?:AmbienteId[];revision:number;modelBindings?:{provider:string;authProfileId:string;modelIds:string[]}[];businessDna?:BusinessDna;setup:{business:string;voice:string;people:string;objective:string;sourceNotes:string};sources:{label:string;url:string}[];contextIds:string[];areaIds:string[];linkedContextIds:string[];linkedProjectIds:string[];capabilities:'all'|'read'|'edit';access:'owner-pilot'|'member-pilot'|'personal-primary'|'personal-operator';accessRole?:'owner'|'editor'|'viewer'|'primary'|'operator';runtimeAccess?:'owner'|'blocked'|'trusted-pilot'|'personal-isolated';trustedPilot?:boolean};
export const OWNER_PROFILE:ClientProfile={id:'fe',name:'FE',businessName:'Felipe Dutra',kind:'owner',ambienteIds:['business','studio','self','home','out'],revision:1,setup:{business:'',voice:'',people:'',objective:'',sourceNotes:''},sources:[],contextIds:[],areaIds:[],linkedContextIds:[],linkedProjectIds:[],capabilities:'all',access:'owner-pilot',accessRole:'owner',runtimeAccess:'owner'};
let active:ClientProfile=OWNER_PROFILE;
let activeAmbiente:AmbienteId='business';
export function getClientProfile(){return active;}
export function setClientProfile(profile:ClientProfile){active=profile;}
export function getClientProfileAmbiente(){return activeAmbiente;}
export function setClientProfileAmbiente(ambiente:AmbienteId){activeAmbiente=ambiente;}
export function profileStorageKey(key:string){return active.kind==='owner'?key:`pulso:profile:${active.id}:${key}`;}
export function isolatedProfile(profile=active){return profile.access==='member-pilot'||profile.access==='personal-primary'||profile.access==='personal-operator';}
export function personalProfile(profile=active){return profile.kind==='personal'&&(profile.access==='personal-primary'||profile.access==='personal-operator')&&profile.runtimeAccess==='personal-isolated';}
export function sharedOwnerEnvironment(profile=active,ambiente=activeAmbiente){return personalProfile(profile)&&PERSONAL_SHARED_OWNER_AMBIENTES.includes(ambiente);}
export function canonicalRecordProfileId(profile=active,ambiente=activeAmbiente){return sharedOwnerEnvironment(profile,ambiente)?'fe':profile.id;}
export function contextInClientProfile(contextId:unknown,profile=active):boolean{
 if(typeof contextId!=='string')return false;
 return profile.kind==='owner'?!contextId.startsWith('client_')&&!contextId.startsWith('personal_'):profile.contextIds.includes(contextId)||contextId.startsWith(profile.kind==='personal'?`personal_${profile.id}_`:`client_${profile.id}_`);
}
export function recordInClientProfile(record:{profileId?:unknown;contextId?:unknown;id?:unknown;areaId?:unknown;areaRef?:unknown;sharedWithPersonalNati?:unknown},profile=active){
 if(record.profileId){
  if(record.profileId===profile.id)return true;
  if(profile.kind==='personal'&&record.profileId==='fe')return record.sharedWithPersonalNati===true&&personalEnvironmentScope(recordAmbientes(record as {ambienteIds?:unknown;originAmbiente?:unknown}))==='shared-owner';
  return false;
 }
 if(profile.kind==='owner')return !/^(client|personal)_/.test(String(record.id||record.contextId||''));
 if(record.contextId&&contextInClientProfile(record.contextId,profile))return true;
 return profile.areaIds.includes(String(record.areaRef||record.areaId||record.id||''));
}
export function clientProfileContext(profile=active){return {id:profile.id,name:profile.name,businessName:profile.businessName,kind:profile.kind,ambienteIds:profile.ambienteIds,access:profile.access,accessRole:profile.accessRole||'owner',runtimeAccess:profile.runtimeAccess||'owner',capabilities:profile.capabilities,setup:profile.setup,businessDna:profile.businessDna,sources:profile.sources,dataPolicy:'Somente contexto e fontes explicitamente vinculados a este perfil. Capacidade comum não autoriza dados, contas ou credenciais de outros perfis.'};}
export function trustedMemberProfile(profile=active){return profile.access==='member-pilot'&&profile.trustedPilot===true&&profile.runtimeAccess==='trusted-pilot';}
