// Test-only resolver: missing unchanged adapter dependencies come from the live
// workspace read-only. Candidate source is never copied over live scripts.
import {createRequire} from 'node:module';
const require=createRequire('/root/.openclaw/workspace/scripts/pulso_openclaw_runtime_adapter.mjs');
export async function resolve(specifier,context,nextResolve){
 try{return await nextResolve(specifier,context);}catch(error){
  if(context.parentURL?.includes('/runtime-candidate/scripts/')&&specifier.startsWith('./'))return nextResolve(new URL(specifier,'file:///root/.openclaw/workspace/scripts/').href,context);
  if(context.parentURL?.includes('/runtime-candidate/scripts/')&&specifier==='google-auth-library')return {url:new URL('file://'+require.resolve(specifier)).href,shortCircuit:true};
  throw error;
 }
}
