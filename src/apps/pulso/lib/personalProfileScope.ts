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
