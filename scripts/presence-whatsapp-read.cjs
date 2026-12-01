// Fixed read-only operations on the canonical synchronized Gateway store.
const validJid=value=>typeof value==='string'&&/^\d{5,24}(?:@s\.whatsapp\.net|@g\.us|@lid)$/.test(value);
function invalid(code){throw Object.assign(Error(code),{status:400});}
async function readWhatsApp(input,execute){
 const run=async args=>{const{stdout}=await execute('/root/go/bin/wacli',['--read-only',...args,'--json'],{timeout:4000,maxBuffer:1024*1024});const r=JSON.parse(stdout);if(!r.success)throw Error('whatsapp_read_failed');return r.data;};
 const common={source:'whatsapp:synchronized_history',retrievedAt:new Date().toISOString()};
 if(!input.chatId){
  if(typeof input.query!=='string'||!input.query.trim()||input.query.length>160)invalid('invalid_query');
  const chats=await run(['chats','list','--query',input.query.trim(),'--limit','20']);
  return {...common,step:'chats_found',matches:chats.map(c=>({chatId:c.jid,name:c.name,kind:c.kind,lastMessageAt:c.last_message_ts})),instruction:'Escolha somente a conversa correspondente. Em ambiguidade, peça esclarecimento. Se Fe pediu acompanhamento, diga qual conversa foi encontrada antes da leitura. Depois use whatsapp com chatId e, se necessário, senderId para ler mensagens recebidas.'};
 }
 if(!validJid(input.chatId))invalid('invalid_chat');
 if(input.senderId&&!validJid(input.senderId))invalid('invalid_sender');
 const args=['messages','list','--chat',input.chatId,'--from-them','--limit','10'];
 if(input.senderId)args.push('--sender',input.senderId);
 const [data,health]=await Promise.all([run(args),run(['doctor']).catch(()=>null)]);
 const lastSyncAt=health?.store?.last_sync_at||null,age=lastSyncAt?Date.now()-Date.parse(lastSyncAt):NaN;
 return {...common,step:'messages_read',chatId:input.chatId,lastSyncAt,freshness:!Number.isFinite(age)?'unknown':age>300000?'stale':'recent',messages:(data.messages||[]).map(m=>({id:m.MsgID,sender:m.SenderName,senderId:m.SenderJID,at:m.Timestamp,text:m.Text||m.MediaCaption||'',media:m.MediaType||null,revoked:!!m.Revoked})),instruction:'Somente mensagens recebidas, mais recentes primeiro. Horários devem ser apresentados em America/Sao_Paulo. Mídia não foi ouvida nem visualizada por esta consulta. Se freshness não for recent, informe a limitação do histórico sincronizado. Não reexecute a consulta pelo modo profundo quando este resultado resolver o pedido.'};
}
module.exports={readWhatsApp};
