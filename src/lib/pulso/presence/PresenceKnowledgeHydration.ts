import {hasReadyNativeWorkspace} from './LiveWorkspaceContext';
/** Remote personal knowledge enriches native context, never gates a scoped native microphone. */
export function preparePresenceKnowledge<T>(options:{
 context:{securityScope?:string;surface?:unknown}|undefined;
 load:()=>Promise<T>;isCurrent:()=>boolean;apply:(data:T)=>void;unavailable?:()=>void;
}) {
 const required=!hasReadyNativeWorkspace(options.context);
 const completion=Promise.resolve().then(options.load).then(data=>{if(options.isCurrent())options.apply(data);})
  .catch(()=>{if(required)throw new Error('presence_context_unavailable');if(options.isCurrent())options.unavailable?.();});
 // Completion is also observable by tests/legacy readiness, without unhandled rejection.
 void completion.catch(()=>{});
 return {completion,beforeMicrophone:required?()=>completion:undefined};
}
