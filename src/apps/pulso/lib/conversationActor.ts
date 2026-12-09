import type {VerifiedActor} from '../services/clientAccessApi';
const names:Record<string,string>={'fe':'Fe','sara-perondi':'Sara','gabriela-frinhani':'Gabi'};
/** Actor is a persisted server snapshot, never inferred from text or current viewer. */
export function persistedConversationActor(record:unknown):VerifiedActor|undefined{
 const actor=(record as {actor?:VerifiedActor}|null)?.actor;
 return actor&&typeof actor.uid==='string'&&actor.uid&&typeof actor.email==='string'&&actor.email?actor:undefined;
}
export function conversationUserLabel(message:{actor?:VerifiedActor;userName?:string}):string{
 const actor=message.actor;
 if(actor?.uid&&actor.email)return (actor.subjectId&&names[actor.subjectId])||actor.name?.trim()||actor.email;
 return message.userName||'pessoa';
}
export function historicalConversationUser(record:{actor?:VerifiedActor;sharedWithMembers?:boolean}):{actor?:VerifiedActor;userName:string}{
 const actor=persistedConversationActor(record);
 return {actor,userName:actor?conversationUserLabel({actor}):record.sharedWithMembers?'pessoa':'Fe'};
}
