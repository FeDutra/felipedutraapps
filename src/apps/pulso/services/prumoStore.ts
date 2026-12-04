import {collection,doc,getDocs,query,runTransaction,where} from 'firebase/firestore';
import {db} from '../../../shared/lib/firebase/client';
import {firestorePaths} from './firestorePaths';

import {preparePrumoRecord,type PrumoRecord} from '../lib/prumo';
export {emptyPrumoRecord,type PrumoRecord,type PrumoRecordStatus,type PrumoRecordType} from '../lib/prumo';
function validRecord(value:unknown):value is PrumoRecord{return !!value&&typeof value==='object'&&typeof (value as PrumoRecord).id==='string'&&typeof (value as PrumoRecord).ownerId==='string'&&typeof (value as PrumoRecord).contextId==='string';}
export async function listPrumoRecords(ownerId:string,contextId:string){
 if(!db)throw Error('persistência administrativa indisponível');
 const snapshot=await getDocs(query(collection(db,firestorePaths.adminRecords()),where('ownerId','==',ownerId)));
 return snapshot.docs.map(item=>item.data()).filter(validRecord).filter(item=>item.contextId===contextId).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}
export async function savePrumoRecord(record:PrumoRecord,expectedRevision:number){
 if(!db)throw Error('persistência administrativa indisponível');
 if(!record.title.trim()||!record.sourceType.trim()||!record.sourceId.trim())throw Error('informe título, tipo de fonte e ID nativo');
 if(record.ownerId.length<3||record.contextId.length<3)throw Error('titular ou contexto inválido');
 if(record.revision!==expectedRevision)throw Error('a revisão mudou · reabra o registro antes de salvar');
 const next=preparePrumoRecord(record,expectedRevision),reference=doc(db,firestorePaths.adminRecord(record.id));
 await runTransaction(db,async transaction=>{const snapshot=await transaction.get(reference);if(snapshot.exists()){const current=snapshot.data() as Partial<PrumoRecord>;if(current.ownerId!==record.ownerId||current.contextId!==record.contextId)throw Error('registro pertence a outro contexto');if(current.revision!==expectedRevision)throw Error('a revisão mudou · reabra o registro antes de salvar');}else if(expectedRevision!==0)throw Error('registro ausente · reabra o acervo');transaction.set(reference,next,{merge:false});});
 return next;
}
