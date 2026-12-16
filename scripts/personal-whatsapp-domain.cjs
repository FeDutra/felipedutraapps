'use strict';
const {personalProfileAccess,verifiedPrincipal,normalizeEmail}=require('./client-access-domain.cjs');
const {OWNER_EMAIL,NATI_EMAIL}=require('./client-profile-domain.cjs');
const fail=(message,status=403)=>{throw Object.assign(Error(message),{status});};
const STORE='/root/.openclaw/private/pulso-personal-whatsapp/nati';
function authorizePersonalWhatsApp(principal,profile,profileId,owner){
 if(profileId!=='nati'||profile?.id!=='nati'||profile.kind!=='personal'||profile.primaryEmail!==NATI_EMAIL||!profile.primaryUid)fail('este WhatsApp pertence ao perfil pessoal Nati');
 const verified=verifiedPrincipal(principal);
 if(verified.email===OWNER_EMAIL&&(!owner||owner.uid!==verified.uid||normalizeEmail(owner.email)!==OWNER_EMAIL))fail('identidade do operador não confirmada');
 const actor=personalProfileAccess(principal,profile,OWNER_EMAIL);
 return {profileId:'nati',ownerUid:profile.primaryUid,actor,store:STORE};
}
function readCommand(input){
 const limit=input.limit===undefined?20:input.limit;
 if(!Number.isInteger(limit)||limit<1||limit>50)fail('use um limite entre 1 e 50',400);
 if(input.action==='chats'){
  if(input.query!==undefined&&(typeof input.query!=='string'||input.query.length>160))fail('busca inválida',400);
  return ['chats','list','--limit',String(limit),...(input.query?['--query',input.query]:[])];
 }
 if(input.action==='messages'){
  if(typeof input.jid!=='string'||! /^(?:[0-9]{6,20}@s\.whatsapp\.net|[0-9-]{6,45}@g\.us)$/.test(input.jid))fail('conversa inválida',400);
  return ['messages','list','--chat',input.jid,'--limit',String(limit)];
 }
 fail('ação de leitura indisponível',405);
}
function projectRead(action,value){
 const rows=Array.isArray(value)?value:Array.isArray(value?.messages)?value.messages:[];
 return rows.slice(0,50).map(row=>action==='chats'?{
  jid:String(row.jid||'').slice(0,100),name:String(row.name||'').slice(0,200),kind:String(row.kind||'').slice(0,40),lastMessageAt:row.last_message_ts||null,unread:row.unread===true,
 }:{
  id:String(row.MsgID||row.id||'').slice(0,180),chatJid:String(row.ChatJID||row.chat_jid||'').slice(0,100),senderName:String(row.SenderName||row.sender_name||'').slice(0,200),senderJid:String(row.SenderJID||row.sender_jid||'').slice(0,100),fromMe:row.FromMe===true,text:String(row.DisplayText||row.Text||row.text||'').slice(0,8000),timestamp:row.Timestamp||row.timestamp||null,mediaType:String(row.MediaType||'').slice(0,100),
 });
}
module.exports={STORE,authorizePersonalWhatsApp,readCommand,projectRead,fail};
