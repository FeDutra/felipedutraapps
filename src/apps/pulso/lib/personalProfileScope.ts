import type {AmbienteId} from './ambientes';

export const PERSONAL_PRIVATE_AMBIENTES:readonly AmbienteId[]=['business','studio','self'];
export const PERSONAL_SHARED_OWNER_AMBIENTES:readonly AmbienteId[]=['home','out'];

export function personalEnvironmentScope(ids:readonly AmbienteId[]):'private'|'shared-owner'|'mixed'|null{
 if(!ids.length)return null;
 if(ids.every(id=>PERSONAL_PRIVATE_AMBIENTES.includes(id)))return 'private';
 if(ids.every(id=>PERSONAL_SHARED_OWNER_AMBIENTES.includes(id)))return 'shared-owner';
 return 'mixed';
}
export function recordAmbientes(record:{ambienteIds?:unknown;originAmbiente?:unknown}):AmbienteId[]{
 const ids=Array.isArray(record.ambienteIds)?record.ambienteIds.filter((id):id is AmbienteId=>typeof id==='string'&&([...PERSONAL_PRIVATE_AMBIENTES,...PERSONAL_SHARED_OWNER_AMBIENTES] as string[]).includes(id)):[];
 if(!ids.length&&typeof record.originAmbiente==='string'&&([...PERSONAL_PRIVATE_AMBIENTES,...PERSONAL_SHARED_OWNER_AMBIENTES] as string[]).includes(record.originAmbiente))ids.push(record.originAmbiente as AmbienteId);
 return [...new Set(ids)];
}

/** New owner objects in the explicitly shared HOME/OUT inherit that space's membership. */
export function ownerSharedEnvironmentMetadata(profile: {id:string;kind:string}, record: {ambienteIds?:unknown;originAmbiente?:unknown}) {
 const ids=recordAmbientes(record);
 if(profile.kind!=='owner'||profile.id!=='fe'||personalEnvironmentScope(ids)!=='shared-owner')return {};
 const origin=typeof record.originAmbiente==='string'?record.originAmbiente:ids[0];
 if(!PERSONAL_SHARED_OWNER_AMBIENTES.includes(origin as AmbienteId))return {};
 return {ambienteIds:ids,originAmbiente:origin,sharedWithPersonalNati:true,sharedPersonalProfileIds:['nati']};
}
