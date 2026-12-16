'use strict';

const PRIVATE_AMBIENTES=Object.freeze(['business','studio','self']);
const SHARED_AMBIENTES=Object.freeze(['home','out']);
const ALL_AMBIENTES=Object.freeze([...PRIVATE_AMBIENTES,...SHARED_AMBIENTES]);

function environmentScope(ambienteIds){
 if(!Array.isArray(ambienteIds)||!ambienteIds.length)return null;
 const ids=[...new Set(ambienteIds)];
 if(ids.some(id=>!ALL_AMBIENTES.includes(id)))return null;
 if(ids.every(id=>PRIVATE_AMBIENTES.includes(id)))return 'private';
 if(ids.every(id=>SHARED_AMBIENTES.includes(id)))return 'shared-owner';
 return 'mixed';
}
function recordAmbientes(record){
 const ids=Array.isArray(record?.ambienteIds)?record.ambienteIds.filter(Boolean):[];
 if(!ids.length&&typeof record?.originAmbiente==='string')ids.push(record.originAmbiente);
 return [...new Set(ids)];
}
function personalRecordScope(record){return environmentScope(recordAmbientes(record));}
function storageProfileId(scope){return scope==='shared-owner'?'fe':'nati';}

module.exports={PRIVATE_AMBIENTES,SHARED_AMBIENTES,ALL_AMBIENTES,environmentScope,recordAmbientes,personalRecordScope,storageProfileId};
