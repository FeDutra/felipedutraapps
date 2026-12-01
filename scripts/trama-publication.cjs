// Single-image Instagram publication, promoting the existing draft. No retries after an uncertain effect.
const {createHash}=require('node:crypto');
const {fail}=require('./trama-domain.cjs');
const {binary}=require('./trama-media.cjs');
const MEDIA_ORIGIN='https://atendimento.72-62-105-195.nip.io';
async function checkPublicImage(url,sha){
 let u;try{u=new URL(url);}catch{fail('a mídia ainda não tem endereço público verificável',409);}
 if(u.origin!==MEDIA_ORIGIN||!/^\/pulso-trama\/uploads\/\d{4}\/\d{1,2}\/\d{1,2}\/[a-zA-Z0-9_-]+\.(png|jpe?g)$/.test(u.pathname)||u.search||u.hash)fail('endereço de mídia fora do publicador autorizado',409);
 let bytes;try{bytes=await binary(u.href);}catch{fail('a imagem não está acessível ao Instagram: a rota pública de mídia precisa ser habilitada',409);}
 if(createHash('sha256').update(bytes).digest('hex')!==sha)fail('a imagem pública não corresponde à revisão aprovada',409);
 const meta=await require('sharp')(bytes).metadata();
 if(!meta.width||!meta.height||meta.width/meta.height<0.8||meta.width/meta.height>1.91)fail('imagem fora da proporção de feed: use 4:5 até 1,91:1',409);
 return true;
}
async function publicationCheck({board,id,profiles,engine,publicImage=checkPublicImage}){
 const i=board.items.find(i=>i.id===id);if(!i)fail('conteúdo não encontrado',404);
 if(i.approval?.revision!==i.revision)fail('aprove a revisão atual antes de publicar',409);
 const receipt=board.receipts.find(r=>r.kind==='postiz-draft'&&r.itemId===id&&r.itemRevision===i.revision);
 if(!receipt||receipt.status!=='draft'||receipt.providerIds?.length!==1)fail('prepare e confira um rascunho com imagem antes de publicar',409);
 if(board.receipts.some(r=>r.kind==='postiz-publish'&&r.itemId===id&&r.itemRevision===i.revision))fail('esta revisão já tem tentativa de publicação; confira o recibo sem reenviar',409);
 const profile=profiles.find(p=>p.id===i.profileId);
 const channels=await engine('/integrations');const channel=channels.find(c=>c.id===receipt.integrationId&&!c.disabled);
 const handle=String(channel?.profile||'').replace(/^https:\/\/(www\.)?instagram\.com\//,'').replace(/^@/,'').replace(/\/$/,'');
 if(!profile||handle!==profile.handle||receipt.targetProfile!==handle||!['instagram','instagram-standalone'].includes(channel?.identifier))fail('perfil conectado não corresponde à revisão aprovada',403);
 const variant=receipt.variantId?i.variants.find(v=>v.id===receipt.variantId):null;const text=variant?variant.text:i.text;
 if(!text.trim()||text.length>2200)fail('a legenda precisa ter de 1 a 2.200 caracteres');
 if(i.assets.length!==1||!receipt.media?.providerId||!receipt.media?.providerPath||i.assets[0].sha256!==receipt.media.sha256)fail('rascunho precisa de uma imagem revisada e do recibo de mídia completo',409);
 const date=+new Date(receipt.submittedAt);const q=new URLSearchParams({startDate:new Date(date-86400000).toISOString(),endDate:new Date(date+86400000).toISOString()});
 const result=await engine('/posts?'+q);const remote=(result.posts||[]).find(p=>p.id===receipt.providerIds[0]);
 if(!remote||remote.state!=='DRAFT'||remote.releaseId||remote.releaseURL||remote.integration?.id!==channel.id||createHash('sha256').update(remote.content||'').digest('hex')!==receipt.contentHash||createHash('sha256').update(text).digest('hex')!==receipt.contentHash)fail('rascunho remoto mudou; confira o recibo antes de publicar',409);
 await publicImage(receipt.media.providerPath,receipt.media.sha256);
 return {i,receipt,remote,channel,profile,text};
}
module.exports={publicationCheck,checkPublicImage};
