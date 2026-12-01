import {doc,getDocFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {db} from '@/shared/lib/firebase/client';
import {authService} from '@/shared/services/authService';
import {firestorePaths} from './firestorePaths';
import type {Project} from '../types/pulso.types';
import type {RelationProject} from '../lib/contextRelations';
/** Stable source identity; retry never creates a second project. No Notion migration. */
export async function registerContextProject(project:RelationProject):Promise<Project>{
 if(project.demo)throw Error('exemplo não é projeto real');
 const user=await authService.ensurePulsoAuthReady();
 if(!user||user.isAnonymous)throw Error('entre na conta titular para registrar o projeto');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user.uid+':'+project.id));
 const id='context_'+Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
 const ref=doc(db,firestorePaths.project(id));
 await runTransaction(db,async tx=>{const previous=await tx.get(ref);if(previous.exists()){const data=previous.data();if(data.areaRef!==project.areaId||data.contextRelationOwner!==user.uid||data.contextRelationId!==project.id)throw Error('a identidade da fonte divergiu · nenhuma alteração feita');return;}tx.set(ref,{id,name:project.name,slug:id,areaRef:project.areaId,contextRelationOwner:user.uid,contextRelationId:project.id,status:'open',stage:'planning',priority:'medium',archived:false,sourceRefs:[],createdAt:serverTimestamp(),updatedAt:serverTimestamp()});});
 const saved=await getDocFromServer(ref);if(!saved.exists())throw Error('registro ainda não confirmado · tente novamente com o mesmo projeto');return {...saved.data(),id:saved.id} as Project;
}
