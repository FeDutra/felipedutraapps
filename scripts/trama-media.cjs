// Private ARCA -> bounded binary -> local Postiz. No download tokens or arbitrary URLs.
const http=require('node:http'),https=require('node:https'),fs=require('node:fs/promises'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');const {parseEnv}=require('node:util');const {fail}=require('./trama-domain.cjs');
const MAX_BYTES=8*1024*1024;
function binary(url,{headers={},method='GET',body,maxBytes=MAX_BYTES}={}){return new Promise((resolve,reject)=>{const u=new URL(url);const req=(u.protocol==='https:'?https:http).request(u,{method,headers},res=>{const chunks=[];let size=0;res.on('error',reject);res.on('data',c=>{size+=c.length;if(size>maxBytes)req.destroy(Error('arquivo acima do limite'));else chunks.push(c)});res.on('end',()=>{if(res.statusCode<200||res.statusCode>=300)return reject(Object.assign(Error('não foi possível ler/gravar a mídia ('+res.statusCode+')'),{status:502}));resolve(Buffer.concat(chunks));});});req.setTimeout(30000,()=>req.destroy(Error('mídia sem confirmação de transporte')));req.on('error',reject);req.end(body);});}
function validateImage(bytes,a){
 if(!['image/jpeg','image/png'].includes(a.mime))fail('este corte aceita imagens JPEG e PNG; vídeo e outros formatos ainda não estão homologados');
 if(!bytes.length||bytes.length>MAX_BYTES)fail('imagem precisa ter até 8 MB');
 const png=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!(a.mime==='image/png'?png:jpeg))fail('conteúdo do arquivo não corresponde ao tipo registrado');
 if(createHash('sha256').update(bytes).digest('hex')!==a.sha256)fail('arquivo mudou desde a revisão; vincule a nova versão e revise novamente',409);
 return bytes;
}
async function readArcaImage(owner,context,token,a){
 if(!a.path?.startsWith(`pulso/chats/${context}/attachments/${owner}_`)||!a.sha256?.match(/^[a-f0-9]{64}$/))fail('mídia fora da conta e contexto',403);
 if(!['image/jpeg','image/png'].includes(a.mime))fail('este corte aceita imagens JPEG e PNG');
 const env=parseEnv(await fs.readFile(path.resolve(__dirname,'../.env.production'),'utf8'));
 const bucket=env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;if(!bucket||!/^felipedutraapps\.(appspot\.com|firebasestorage\.app)$/.test(bucket))fail('acervo sem destino de armazenamento reconhecido',503);
 const url='https://firebasestorage.googleapis.com/v0/b/'+bucket+'/o/'+encodeURIComponent(a.path),headers={Authorization:'Firebase '+token};
 const meta=JSON.parse((await binary(url,{headers,maxBytes:64000})).toString());
 const m=meta.metadata||{};if(m.owner!==owner||m.context!==context||m.projectId!==a.projectId||m.revision!==a.revision||m.sha256!==a.sha256||meta.contentType!==a.mime)fail('origem ou revisão da mídia não confere',403);
 if(!Number.isSafeInteger(Number(meta.size))||Number(meta.size)>MAX_BYTES||Number(meta.size)<=0)fail('imagem precisa ter até 8 MB');
 const bytes=await binary(url+'?alt=media',{headers});if(bytes.length!==Number(meta.size))fail('tamanho do arquivo não confere',409);return validateImage(bytes,a);
}
async function uploadPostizImage(a,bytes){
 validateImage(bytes,a);const c=JSON.parse(await fs.readFile('/root/.openclaw/secrets/trama-postiz.json','utf8'));
 const boundary='trama-'+randomUUID(),name='trama-'+a.sha256+'.'+(a.mime==='image/png'?'png':'jpg');
 const raw=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${a.mime}\r\n\r\n`),bytes,Buffer.from(`\r\n--${boundary}--\r\n`)]);
 const result=JSON.parse((await binary('http://127.0.0.1:4017/api/public/v1/upload',{method:'POST',headers:{Authorization:c.apiKey,'Content-Type':'multipart/form-data; boundary='+boundary,'Content-Length':raw.length},body:raw,maxBytes:100000})).toString());
 if(typeof result.id!=='string'||typeof result.path!=='string'||result.status==='failed')throw Error('motor não confirmou a mídia');
 return {id:result.id,path:result.path};
}
module.exports={readArcaImage,uploadPostizImage,validateImage,MAX_BYTES,binary};
