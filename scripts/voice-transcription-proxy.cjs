// Canary ordinary-voice recovery via the existing server-side Whisper account. No browser keys/cookies.
const https = require('node:https');
const MAX_BYTES = 20 * 1024 * 1024;
exports.handle = async function(request, response, pathname) {
  if (pathname !== '/api/pulso/transcribe') return false;
  const fail = (status, error) => {
    if (!response.headersSent) response.writeHead(status, {'content-type':'application/json', 'cache-control':'no-store'});
    if (!response.writableEnded) response.end(JSON.stringify({error}));
  };
  if (request.method !== 'POST') { fail(405, 'Use POST para transcrever áudio.'); return true; }
  const mime = String(request.headers['content-type'] || '').split(';')[0];
  if (!/^audio\//.test(mime)) { fail(415, 'Formato de áudio inválido.'); request.resume(); return true; }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) { fail(413, 'Áudio excede 20 MB.'); request.resume(); return true; }
    chunks.push(chunk);
  }
  if (!bytes) { fail(400, 'Áudio vazio.'); return true; }
  // Reuse the configured server consumer; never copy its credential to browser/env/logs.
  const fs = require('node:fs');
  let key;
  try {
    const config = JSON.parse(fs.readFileSync('/root/.openclaw/workspace/config/whatsapp-outgoing-audio-transcriber.json','utf8'));
    key = fs.readFileSync(config.transcription.api_key_file,'utf8').trim();
  } catch { fail(503, 'Transcritor indisponível.'); return true; }
  const boundary = 'pulso-' + require('node:crypto').randomUUID();
  const responseFormat=request.headers['x-pulso-response-format']==='verbose_json'?'verbose_json':'json';
  const fields = {model:'whisper-large-v3-turbo',language:'pt',response_format:responseFormat,temperature:'0'};
  const parts = Object.entries(fields).map(([name,value]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
  const ext = {'audio/wav':'wav','audio/mp4':'m4a','audio/mpeg':'mp3','audio/ogg':'ogg'}[mime] || 'webm';
  parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audio.${ext}"\r\nContent-Type: ${mime}\r\n\r\n`), ...chunks, Buffer.from(`\r\n--${boundary}--\r\n`));
  const body = Buffer.concat(parts);
  const upstream = https.request('https://api.groq.com/openai/v1/audio/transcriptions', {
    method:'POST', headers:{'authorization':`Bearer ${key}`,'content-type':`multipart/form-data; boundary=${boundary}`, 'content-length':body.length},
  }, result => {
    const output = [];
    result.on('data', chunk => output.push(chunk));
    result.on('error', () => fail(502, 'Resposta de transcrição interrompida.'));
    result.on('end', () => {
      if (result.statusCode !== 200) return fail(result.statusCode === 429 ? 429 : 502, 'Transcrição indisponível. O áudio permanece recuperável.');
      try {
        const data = JSON.parse(Buffer.concat(output).toString());
        const segments=responseFormat==='verbose_json'&&Array.isArray(data.segments)?data.segments.slice(0,10000).map(segment=>({start:Number(segment.start),end:Number(segment.end),text:String(segment.text||'').slice(0,4000)})).filter(segment=>Number.isFinite(segment.start)&&Number.isFinite(segment.end)&&segment.end>=segment.start&&segment.text.trim()):undefined;
        response.writeHead(200, {'content-type':'application/json', 'cache-control':'no-store'});
        response.end(JSON.stringify({text:String(data.text || ''),...(segments?{segments}:{}),engine:'whisper-large-v3-turbo'}));
      } catch { fail(502, 'Resposta de transcrição inválida.'); }
    });
  });
  const timer = setTimeout(() => upstream.destroy(new Error('deadline')), 170000);
  upstream.on('close', () => clearTimeout(timer));
  upstream.on('error', () => fail(502, 'Serviço de transcrição indisponível. O áudio deve ser preservado para nova tentativa.'));
  response.on('close', () => { if (!response.writableEnded) upstream.destroy(); });
  upstream.end(body);
  return true;
};
