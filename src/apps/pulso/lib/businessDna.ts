import schema from './business-dna.schema.json';
import type {ClientProfile} from './clientProfiles';
export type BusinessAnswer={value:string;status:'imported'|'informed'|'confirmed';sourceRefs:string[];origin?:'profile-setup'|'manual'};
export type BusinessDna={schemaVersion:1;profileId:string;answers:Record<string,BusinessAnswer>;reviewedBlocks:string[]};
export const BUSINESS_BLOCKS=schema.blocks;
export function profileDna(profile:ClientProfile):BusinessDna{
 if(profile.businessDna)return structuredClone(profile.businessDna);
 const answers:BusinessDna['answers']={};
 for(const [key,value] of Object.entries({'identity.brandName':profile.businessName,'identity.history':profile.setup.business,'identity.goals':profile.setup.objective,'positioning.brandLanguage':profile.setup.voice,'operations.existingRoles':profile.setup.people}))if(value)answers[key]={value,status:'imported',sourceRefs:[],origin:'profile-setup'};
 return {schemaVersion:1,profileId:profile.id,answers,reviewedBlocks:[]};
}

export function resolveBusinessSection(value:string|null):string|null{return value==='1'?'overview':value&&['overview','guided','models','identity','positioning','persona','products','channels','operations','financials','history','history-log'].includes(value)?value:null;}
