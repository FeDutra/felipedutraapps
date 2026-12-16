import {defineToolPlugin} from 'openclaw/plugin-sdk/tool-plugin';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execute=promisify(execFile),ACCOUNT='natalia.bressan@gmail.com',STORE='/root/.openclaw/private/pulso-personal-whatsapp/nati';
export const CONNECTION_URL='https://felipedutraapps.web.app/pulso/live?client=nati&connections=personal';
function text(value,max=300){if(typeof value!=='string'||!value.trim()||value.length>max||value.startsWith('-')||value.includes('\0'))throw Error('invalid_personal_query');return value;}
export function planGoogle(input){
 switch(input.action){
 case 'status':return ['auth','list'];
 case 'search_mail':return ['gmail','messages','search',text(input.query),'--max','20','--timezone','America/Sao_Paulo'];
 case 'get_mail':if(!/^[a-f0-9]{8,32}$/.test(input.id||''))throw Error('invalid_message_id');return ['gmail','get',input.id,'--format','full'];
 case 'search_drive':return ['drive','search',text(input.query),'--max','20'];
 case 'list_events':return ['calendar','events','primary','--from',text(input.from,40),'--to',text(input.to,40),'--max','30'];
 default:throw Error('personal_action_not_available');
 }
}
export function planWhatsApp(input){
 if(input.action==='status')return ['auth','status'];
 if(input.action==='chats')return ['chats','list','--limit','20'];
 if(input.action==='messages'){if(!/^[0-9]{6,20}@(s\.whatsapp\.net|g\.us)$/.test(input.jid||''))throw Error('invalid_chat_id');return ['messages','list','--chat',input.jid,'--limit','30'];}
 throw Error('personal_action_not_available');
}
export async function personalRead(kind,input,run=execute){
 if(input.action==='connect')return {connected:false,nextAction:'Abra a conexão própria na PULSO e conclua a autorização ou leitura do QR.',url:CONNECTION_URL+'&service='+(kind==='google'?'google':'whatsapp'),profileId:'nati'};
 const args=kind==='google'?['--account',ACCOUNT,'--client','default','--json','--no-input',...planGoogle(input)]:['--store',STORE,'--json','--read-only',...planWhatsApp(input)];
 try{const {stdout}=await run(kind==='google'?'/usr/local/bin/gog':'/root/go/bin/wacli',args,{timeout:25000,maxBuffer:2*1024*1024});const result=JSON.parse(stdout);
  if(kind==='google'&&input.action==='status'){const account=(result.accounts||[]).find(x=>x.email?.toLowerCase()===ACCOUNT&&(x.client||'default')==='default');return {profileId:'nati',account:ACCOUNT,connected:!!account,services:account?.services||[],url:CONNECTION_URL+'&service=google'};}
  return {profileId:'nati',...(kind==='google'?{account:ACCOUNT}:{}),result};
 }catch{return {profileId:'nati',connected:false,error:'A conexão própria não respondeu ou ainda precisa de autorização. O texto foi preservado.',url:CONNECTION_URL+'&service='+(kind==='google'?'google':'whatsapp')};}
}
const schema=(actions,extra={})=>({type:'object',additionalProperties:false,required:['action'],properties:{action:{type:'string',enum:actions},...extra}});
export default defineToolPlugin({id:'pulso-personal-tools',name:'PULSO personal connections',description:'Google and WhatsApp read tools scoped to Nati own accounts.',tools:tool=>['google','whatsapp'].map(kind=>tool({
 name:'pulso_personal_'+kind,label:kind==='google'?'Google próprio de Nati':'WhatsApp próprio de Nati',description:'Use somente conexões próprias da Nati. Consulta em leitura; conectar oferece o fluxo oficial na PULSO. Não acessa contasFe, não envia e não altera dados.',optional:true,workspaceAccess:false,
 parameters:kind==='google'?schema(['status','connect','search_mail','get_mail','search_drive','list_events'],{query:{type:'string',maxLength:300},id:{type:'string',maxLength:40},from:{type:'string',maxLength:40},to:{type:'string',maxLength:40}}):schema(['status','connect','chats','messages'],{jid:{type:'string',maxLength:90}}),
 factory:({toolContext:context})=>{
  if(context.agentId!=='nati'||!String(context.sessionKey||'').startsWith('agent:nati:'))return null;
  return {name:'pulso_personal_'+kind,label:kind==='google'?'Google próprio de Nati':'WhatsApp próprio de Nati',description:'Conexão própria de Nati, em leitura.',parameters:kind==='google'?schema(['status','connect','search_mail','get_mail','search_drive','list_events'],{query:{type:'string',maxLength:300},id:{type:'string',maxLength:40},from:{type:'string',maxLength:40},to:{type:'string',maxLength:40}}):schema(['status','connect','chats','messages'],{jid:{type:'string',maxLength:90}}),async execute(_id,args){const result=await personalRead(kind,args);return {content:[{type:'text',text:JSON.stringify(result)}],details:{profileId:'nati',readOnly:true}};}};
 }
}))});
