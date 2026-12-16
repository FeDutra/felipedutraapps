import {verifiedActorLabel,verifiedActorBlock} from './pulso_verified_actor.mjs';
import {enforceRuntimeAuthority} from './pulso_runtime_authority.mjs';
import {buildModelCatalog,scopeModelCatalog,applySessionModel,readSessionModelState,authorizedSelection} from './pulso-model-catalog.mjs';
import {isAdmissionBusy,recoverBusyAdmission} from './pulso_admission_recovery.mjs';
import { resolveClientProfileContext } from './pulso_client_profile_context.mjs';
import { readSourceCache, requestRefresh } from './pulso_area_source_cache.mjs';
import { createQuestionBridge } from './pulso_questions.mjs';
import { executeCallRequest } from './pulso_call_adapter.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { loadConfig } from '/usr/lib/node_modules/openclaw/dist/index.js';
import { pathToFileURL } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { TASK_OUTCOME_CONTRACT, extractTaskOutcome, taskProgress, shouldContinueTask, continuationInput } from './pulso_task_outcome.mjs';
import { promisify } from 'node:util';
import { GoogleAuth } from 'google-auth-library';
import {
  DEVICE_EXECUTION_TARGETS,
  applyExecutionAffinity,
  readExecutionAffinity,
  writeExecutionAffinity,
  resolveExecutionTarget,
  selectTrustedExecutionTarget,
} from './pulso_device_origin.mjs';

const execFileAsync = promisify(execFile);

const OPENCLAW_DIST_DIR = '/usr/lib/node_modules/openclaw/dist';

// A Pulso sustenta turnos longos por ate 5 horas. Esse contrato pertence ao
// runtime, nao ao provider: Claude, Codex ou qualquer outro motor pode emitir
// sinais diferentes, mas o adapter nao deve abandonar uma execucao antes da
// janela que a interface promete. Valor 0 continua significando sem limite.
const PULSO_LONG_TURN_WINDOW_MS = 5 * 60 * 60 * 1000;
const CONFIGURED_RESPONSE_TIMEOUT_MS = Number.parseInt(
  process.env.PULSO_OPENCLAW_RESPONSE_TIMEOUT_MS || String(PULSO_LONG_TURN_WINDOW_MS),
  10,
);
const RESPONSE_TIMEOUT_MS = CONFIGURED_RESPONSE_TIMEOUT_MS === 0
  ? 0
  : Math.max(CONFIGURED_RESPONSE_TIMEOUT_MS, PULSO_LONG_TURN_WINDOW_MS);
const RESPONSE_FINAL_GRACE_MS = Number.parseInt(process.env.PULSO_OPENCLAW_RESPONSE_FINAL_GRACE_MS || '15000', 10);
const RESPONSE_IDLE_MS = Number.parseInt(process.env.PULSO_OPENCLAW_RESPONSE_IDLE_MS || '12000', 10);
const CHAT_SEND_TIMEOUT_MS = Number.parseInt(process.env.PULSO_OPENCLAW_CHAT_SEND_TIMEOUT_MS || '30000', 10);
const POLL_INTERVAL_MS = Number.parseInt(process.env.PULSO_OPENCLAW_POLL_INTERVAL_MS || '1000', 10);
const HISTORY_LIMIT = Number.parseInt(process.env.PULSO_OPENCLAW_HISTORY_LIMIT || '12', 10);
const HISTORY_TIMEOUT_MS = Number.parseInt(process.env.PULSO_OPENCLAW_HISTORY_TIMEOUT_MS || '5000', 10);
const HISTORY_MESSAGE_MAX_CHARS = Number.parseInt(process.env.PULSO_OPENCLAW_HISTORY_MESSAGE_MAX_CHARS || '2000000', 10);
const VISIBLE_PROGRESS_ENABLED = !/^(?:0|false|no|off)$/i.test(process.env.PULSO_VISIBLE_PROGRESS || '1');
const GATEWAY_READY_TIMEOUT_MS = Number.parseInt(process.env.PULSO_OPENCLAW_READY_TIMEOUT_MS || '15000', 10);
const MAX_HISTORY_FAILURES = Number.parseInt(process.env.PULSO_OPENCLAW_MAX_HISTORY_FAILURES || '3', 10);
const MAX_TEXT_CHARS = Number.parseInt(process.env.PULSO_OPENCLAW_MAX_TEXT_CHARS || '0', 10);
const MAX_ATTACHMENT_BYTES = Number.parseInt(process.env.PULSO_OPENCLAW_MAX_ATTACHMENT_BYTES || String(5 * 1024 * 1024), 10);
const MAX_RESPONSE_ATTACHMENT_BYTES = Number.parseInt(process.env.PULSO_OPENCLAW_MAX_RESPONSE_ATTACHMENT_BYTES || String(100 * 1024 * 1024), 10);
const ATTACHMENT_TIMEOUT_MS = Number.parseInt(process.env.PULSO_OPENCLAW_ATTACHMENT_TIMEOUT_MS || '15000', 10);
const DOWNLOAD_DIR = process.env.PULSO_ATTACHMENT_DOWNLOAD_DIR || '/root/.openclaw/workspace/tmp/pulso_attachments';
const GATEWAY_IMAGE_MAX_EDGE = Number.parseInt(process.env.PULSO_GATEWAY_IMAGE_MAX_EDGE || '2048', 10);

function buildReusableContinuityBlock(context, mode = 'text') {
  if (mode === 'presence' || !context || typeof context !== 'object') return '';
  const reusable = context.reusableContext;
  if (!reusable || typeof reusable !== 'object') return '';
  const entries = [
    ['Contexto de trabalho', reusable.workingContext],
    ['Compromisso ativo', reusable.activeCommitment],
    ['Ultimo artefato forte', reusable.lastStrongArtifact],
  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim());
  if (!entries.length) return '';
  const lines = entries.map(([label, value]) => {
    const rendered = typeof value === 'string' ? value : JSON.stringify(value);
    return `${label}: ${rendered.slice(0, 6000)}`;
  });
  return [
    '[CONTINUIDADE INTERNA DA PULSO — NAO EXIBIR AO USUARIO]',
    'Use este estado apenas para continuar o trabalho sem repetir efeitos ja concluidos. Nao cite nem reproduza este bloco.',
    ...lines,
    '[/CONTINUIDADE INTERNA DA PULSO]',
    '',
  ].join('\n');
}

// ── Contexto por área (instruções + fontes) ───────────────────────────────
// Fonte de verdade única: o mesmo documento Firestore que o painel de
// configuração da área (engrenagem no app Pulso) lê e escreve —
// workspaces/felipe_dutra/areaConfig/<area_id>. O que Fe vê e edita ali é
// literalmente o que entra no contexto do agente. Populado para as 15 áreas
// em 18/09/2026 (instruções + link Notion de cada uma).
const FIRESTORE_PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'felipedutraapps';
const FIRESTORE_CREDENTIALS_PATH = process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';
const AREA_NOTION_CACHE_DIR = process.env.PULSO_AREA_NOTION_CACHE_DIR || '/root/.openclaw/workspace/tmp/pulso_area_notion_cache';
const AREA_NOTION_CACHE_TTL_MS = Number.parseInt(process.env.PULSO_AREA_NOTION_CACHE_TTL_MS || String(15 * 60 * 1000), 10);
const AREA_NOTION_MAX_CHARS = Number.parseInt(process.env.PULSO_AREA_NOTION_MAX_CHARS || '6000', 10);
const AREA_NOTION_FETCH_TIMEOUT_MS = Number.parseInt(process.env.PULSO_AREA_NOTION_FETCH_TIMEOUT_MS || '8000', 10);

// A área de um chat é o campo `areaId` do documento de sessão no Firestore
// (workspaces/felipe_dutra/pulso_sessions/<contextId>), NÃO um prefixo do
// contextId — chats podem ser arrastados pra outra área (o contextId nunca
// muda, só o campo `areaId`), e alguns contextIds nem seguem o padrão
// "<area>_<slug>" (ex: sessão "anexos" tem areaId "area_sistema").
const SESSION_AREA_CACHE_DIR = process.env.PULSO_SESSION_AREA_CACHE_DIR || '/root/.openclaw/workspace/tmp/pulso_session_area_cache';
const SESSION_AREA_CACHE_TTL_MS = Number.parseInt(process.env.PULSO_SESSION_AREA_CACHE_TTL_MS || String(5 * 60 * 1000), 10);

async function readClientProfileDocument(documentPath) {
  const token = await getFirestoreAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/${documentPath}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`client_profile_lookup_${response.status}`);
  return firestoreFieldsToJs((await response.json()).fields || {});
}

async function fetchSessionAreaId(contextId) {
  if (!contextId) return '';
  try {
    const cachePath = path.join(SESSION_AREA_CACHE_DIR, `${contextId}.json`);
    try {
      const raw = await fs.readFile(cachePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.fetchedAt === 'number' && Date.now() - parsed.fetchedAt < SESSION_AREA_CACHE_TTL_MS) {
        return parsed.areaId || '';
      }
    } catch {
      // sem cache, segue pro fetch
    }

    const token = await getFirestoreAccessToken();
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/workspaces/felipe_dutra/pulso_sessions/${contextId}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 404) return '';
    if (!res.ok) throw new Error(`firestore_status_${res.status}`);
    const json = await res.json();
    const fields = firestoreFieldsToJs(json.fields || {});
    const areaId = typeof fields.areaId === 'string' ? fields.areaId : '';

    await fs.mkdir(SESSION_AREA_CACHE_DIR, { recursive: true });
    await fs.writeFile(cachePath, JSON.stringify({ areaId, fetchedAt: Date.now() }), 'utf8');
    return areaId;
  } catch (err) {
    log(`session_area_lookup_failed contextId=${contextId} error=${String(err?.message || err)}`);
    return '';
  }
}

async function readAreaConfigCache(areaDocId) {
  try {
    const raw = await fs.readFile(path.join(AREA_NOTION_CACHE_DIR, `${areaDocId}.json`), 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.fetchedAt === 'number') return parsed;
  } catch {
    // sem cache ainda, ou cache corrompido: segue pro fetch
  }
  return null;
}

async function writeAreaConfigCache(areaDocId, config) {
  try {
    await fs.mkdir(AREA_NOTION_CACHE_DIR, { recursive: true });
    await fs.writeFile(
      path.join(AREA_NOTION_CACHE_DIR, `${areaDocId}.json`),
      JSON.stringify({ config, fetchedAt: Date.now() }),
      'utf8'
    );
  } catch (err) {
    log(`area_config_cache_write_failed area=${areaDocId} error=${String(err?.message || err)}`);
  }
}

let areaRefreshQueued = false;
async function fetchAreaNotionMarkdown(pageId) {
  const source = await readSourceCache(pageId, { refresh: id => {
    // One short-lived refresh per adapter avoids a cold-start process burst.
    if (!areaRefreshQueued) { areaRefreshQueued = true; requestRefresh(id); }
  } });
  log(JSON.stringify({ event: 'area_source_cache', pageId, state: source.state }));
  return source.text;
}

function extractNotionPageId(url) {
  if (!url) return '';
  const match = String(url).match(/([a-f0-9]{32})(?:[?#]|$)/i);
  return match ? match[1] : '';
}

let googleAuthClientPromise = null;
async function getFirestoreAccessToken() {
  if (!googleAuthClientPromise) {
    const auth = new GoogleAuth({ keyFilename: FIRESTORE_CREDENTIALS_PATH, scopes: ['https://www.googleapis.com/auth/datastore'] });
    googleAuthClientPromise = auth.getClient();
  }
  const client = await googleAuthClientPromise;
  const tokenResponse = await client.getAccessToken();
  return typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
}

function firestoreValueToJs(value) {
  if (value == null) return null;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(firestoreValueToJs);
  if ('mapValue' in value) return firestoreFieldsToJs(value.mapValue.fields || {});
  return null;
}

function firestoreFieldsToJs(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = firestoreValueToJs(v);
  return out;
}

function jsToFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(jsToFirestoreValue) } };
  }
  if (typeof value === 'object') {
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(value)
            .filter(([, nested]) => nested !== undefined)
            .map(([key, nested]) => [key, jsToFirestoreValue(nested)]),
        ),
      },
    };
  }
  return { stringValue: String(value) };
}

async function patchFirestoreDocument(documentPath, fields, expectedUpdateTime = null) {
  const token = await getFirestoreAccessToken();
  const url = new URL(
    `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/${documentPath}`,
  );
  if (expectedUpdateTime) url.searchParams.set('currentDocument.updateTime', expectedUpdateTime);
  for (const key of Object.keys(fields)) url.searchParams.append('updateMask.fieldPaths', key);
  const body = {
    fields: Object.fromEntries(
      Object.entries(fields)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, jsToFirestoreValue(value)]),
    ),
  };
  const response = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`firestore_patch_failed:${response.status}:${await response.text()}`);
  return response.json();
}

function questionStore() {
 const base = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents`;
 const path = 'workspaces/felipe_dutra/pulso_requests';
 async function request(url, options={}) {
  const token=await getFirestoreAccessToken();
  return fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'}});
 }
 return {
  async create(id,data){
   const res=await request(`${base}/${path}/${id}?currentDocument.exists=false`,{method:'PATCH',body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,jsToFirestoreValue(v instanceof Date?v.toISOString():v)]))})});
   if(!res.ok && res.status!==409 && res.status!==412)throw Error('question_create_failed:'+res.status);
  },
  async get(id){
   if(!/^question_[a-f0-9]{32}$/.test(id||''))throw Error('invalid_question_id');
   const res=await request(`${base}/${path}/${id}`);if(!res.ok)throw Error('question_unavailable');
   return firestoreFieldsToJs((await res.json()).fields);
  },
  async patch(id,fields){
   // Update only status. Never replace answer/claim fields submitted concurrently.
   const status=fields['question.status'];
   const res=await request(`${base}/${path}/${id}?updateMask.fieldPaths=question.status&currentDocument.exists=true`,{method:'PATCH',body:JSON.stringify({fields:{question:{mapValue:{fields:{status:{stringValue:status}}}}}})});
   if(!res.ok)throw Error('question_status_failed:'+res.status);
  },
  async pending(contextId){
   const res=await request(`${base}/workspaces/felipe_dutra:runQuery`,{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'pulso_requests'}],where:{fieldFilter:{field:{fieldPath:'contextId'},op:'EQUAL',value:{stringValue:contextId}}},select:{fields:[{fieldPath:'question'}]}}})});
   if(!res.ok)throw Error('question_context_read_failed:'+res.status);
   return (await res.json()).filter(x=>x.document).map(x=>firestoreFieldsToJs(x.document.fields)).filter(x=>x.question?.status==='pending');
  }
 };
}

async function publishModelCatalog(gateway, sessionKey, profile = null) {
 const [result,authResult]=await Promise.all([
  gateway.request('models.list',{sessionKey},{timeoutMs:15000}),
  gateway.request('models.authStatus',{}, {timeoutMs:15000}),
 ]);
 const catalog=buildModelCatalog(result,authResult);
 const scoped=scopeModelCatalog(catalog,profile);
 const profileId=profile?.id||'fe';
 const id=profileId==='fe'?'meta_model_catalog':`meta_model_catalog_${profileId}`;
 await patchFirestoreDocument(`workspaces/felipe_dutra/pulso_sessions/${id}`,{
  documentKind:'model_catalog',profileId,...scoped,updatedAt:new Date().toISOString(),sourceSessionKey:sessionKey,
 });
 return catalog;
}
async function syncSessionRuntimeState(gateway,sessionKey,contextId,fallbackSelection=null,input=null){
 if(!contextId)return null;
 const state=await readSessionModelState(gateway,sessionKey,fallbackSelection);
 const base=input?.runtimeAuthority?.personalIsolation===true?'workspaces/felipe_dutra/pulso_client_profiles/nati':'workspaces/felipe_dutra';
 if(state)await patchFirestoreDocument(`${base}/pulso_sessions/${contextId}`,state);
 return state;
}

async function fetchAreaConfigDoc(areaDocId) {
  const token = await getFirestoreAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/workspaces/felipe_dutra/areaConfig/${areaDocId}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`firestore_status_${res.status}`);
  const json = await res.json();
  return firestoreFieldsToJs(json.fields || {});
}

// Comentários de andamento são parte do registro humano do trabalho. O limite
// antigo de 400 caracteres cortava raciocínios operacionais no meio. Textos
// maiores agora são divididos em blocos consecutivos: o limite protege cada
// documento do Firestore, mas nunca elimina conteúdo visível.
const PROGRESS_UPDATE_MAX_CHARS = Number.parseInt(process.env.PULSO_PROGRESS_MAX_CHARS || '6000', 10);

function splitProgressText(value, maxChars = PROGRESS_UPDATE_MAX_CHARS) {
  const text = String(value || '').trim();
  const limit = Number.isFinite(maxChars) && maxChars > 0 ? Math.max(200, Math.floor(maxChars)) : 6000;
  if (!text || text.length <= limit) return text ? [text] : [];

  const chunks = [];
  let remaining = text;
  while (remaining.length > limit) {
    const window = remaining.slice(0, limit + 1);
    const minimumUsefulBreak = Math.floor(limit * 0.55);
    const candidates = [
      window.lastIndexOf('\n\n'),
      window.lastIndexOf('\n'),
      window.lastIndexOf('. '),
      window.lastIndexOf(' '),
    ].filter(index => index >= minimumUsefulBreak);
    const cutAt = candidates.length > 0 ? Math.max(...candidates) + 1 : limit;
    chunks.push(remaining.slice(0, cutAt).trim());
    remaining = remaining.slice(cutAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

// Escreve um "progress_update" no Firestore — o Pulso já sabe renderizar
// esse requestType como texto claro sob a resposta em andamento (grupo
// colapsável "em andamento"), agrupado por originRequestId. Nunca lança:
// falha aqui é só telemetria perdida, nunca pode travar a entrega da
// mensagem real.
function safeProgressDocumentId(value) {
  const normalized = String(value || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 900);
  return normalized || `progress_${Date.now()}_${process.pid}`;
}

function persistentProgressDocumentId(originRequestId, itemIdentity) {
  const origin = safeProgressDocumentId(originRequestId || 'sem_request').slice(0, 300);
  const digest = createHash('sha256')
    .update(String(itemIdentity || 'sem_identidade'))
    .digest('hex')
    .slice(0, 20);
  return `progress_${origin}_commentary_${digest}`;
}

// Keep live-document writes ordered: a slow lifecycle PATCH must never
// arrive after the terminal PATCH and reopen a completed process.
function createOrderedProgressWriter(writer) {
  let pending = Promise.resolve();
  return payload => {
    const result = pending.then(() => writer(payload));
    pending = result.catch(() => {});
    return result;
  };
}

async function writeProgressUpdate({ contextId, originRequestId, phase, text, taskOutcome = null, stableId = '', occurredAt = Date.now() }) {
  const trimmed = (text || '').trim();
  if (!trimmed || !isVisibleProgressPayload({phase, text: trimmed})) return;
  try {
    const token = await getFirestoreAccessToken();
    const collectionUrl = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/workspaces/felipe_dutra/pulso_requests`;
    const origin=originRequestId?await readClientProfileDocument('workspaces/felipe_dutra/pulso_requests/'+originRequestId):null;
    const sharedScope=origin?.sharedWithMembers===true&&origin.contextId===contextId&&origin.profileId ? {profileId:{stringValue:origin.profileId},sharedWithMembers:{booleanValue:true}} : {};
    const chunks = splitProgressText(trimmed);
    const eventTime = typeof occurredAt === 'number' ? occurredAt : Date.parse(occurredAt);
    const baseTime = Number.isFinite(eventTime) && eventTime > 0 ? eventTime : Date.now();
    for (let index = 0; index < chunks.length; index += 1) {
      const chunkStableId = stableId
        ? (chunks.length === 1 ? stableId : `${stableId}_part_${index + 1}`)
        : '';
      const url = chunkStableId
        ? `${collectionUrl}/${safeProgressDocumentId(chunkStableId)}`
        : collectionUrl;
      const body = {
        fields: {
          ...sharedScope,
          requestType: { stringValue: 'progress_update' },
          contextId: { stringValue: contextId },
          text: { stringValue: chunks[index] },
          archived: { booleanValue: false },
          requestedAt: { timestampValue: new Date(baseTime + index).toISOString() },
          meta: {
            mapValue: {
              fields: {
                phase: { stringValue: phase || '' },
                ...(taskOutcome ? { taskOutcome: { mapValue: { fields: Object.fromEntries(
                  ['state', 'summary', 'nextAction', 'evidence'].map(key => [key, { stringValue: String(taskOutcome[key] || '') }]),
                ) } } } : {}),
                originRequestId: { stringValue: originRequestId || '' },
                chunkIndex: { integerValue: String(index + 1) },
                chunkCount: { integerValue: String(chunks.length) },
              },
            },
          },
        },
      };
      const res = await fetch(url, {
        method: chunkStableId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        log(`progress_update_write_failed status=${res.status} body=${await res.text()}`);
      }
    }
  } catch (err) {
    log(`progress_update_write_error error=${String(err?.message || err)}`);
  }
}

async function archiveProgressUpdate(stableId) {
  if (!stableId) return;
  try {
    await patchFirestoreDocument(
      `workspaces/felipe_dutra/pulso_requests/${safeProgressDocumentId(stableId)}`,
      { archived: true, archivedAt: new Date().toISOString() },
    );
  } catch (err) {
    log(`progress_update_archive_error error=${String(err?.message || err)}`);
  }
}

// Busca (com cache em disco, TTL configurável) as instruções + fontes da
// área configuradas no Firestore e devolve um bloco de contexto pronto pra
// ser prependado à mensagem do usuário. Nunca lança — qualquer falha apenas
// pula a injeção, pra não travar a entrega da mensagem.
async function getAreaNotionContextBlock(contextId) {
  const areaDocId = await fetchSessionAreaId(contextId);
  if (!areaDocId) return '';
  const shortAreaId = areaDocId.replace(/^area_/, '');

  try {
    let config = null;
    const cached = await readAreaConfigCache(areaDocId);
    if (cached && Date.now() - cached.fetchedAt < AREA_NOTION_CACHE_TTL_MS) {
      config = cached.config;
    } else {
      config = await fetchAreaConfigDoc(areaDocId);
      await writeAreaConfigCache(areaDocId, config);
    }
    if (!config) return '';

    const parts = [];
    if (config.instrucoes && String(config.instrucoes).trim()) {
      parts.push(String(config.instrucoes).trim());
    }

    const fontes = Array.isArray(config.fontes) ? config.fontes : [];
    for (const fonte of fontes) {
      const usedSoFar = parts.join('\n').length;
      const budget = AREA_NOTION_MAX_CHARS - usedSoFar;
      if (budget <= 0) break;
      if (fonte?.type !== 'notion') continue;
      const pageId = extractNotionPageId(fonte.url);
      if (!pageId) continue;
      try {
        const pageText = await fetchAreaNotionMarkdown(pageId);
        if (pageText && pageText.trim()) {
          const clipped = pageText.length > budget ? `${pageText.slice(0, budget)}\n...(truncado)` : pageText;
          parts.push(`### fonte: ${fonte.label || pageId}\n${clipped}`);
        } else {
          parts.push(`### fonte sob demanda: ${fonte.label || pageId}\n${fonte.url}\nCorpo não consultado nesta entrada; consultar a fonte antes de decisões que dependam dela.`);
        }
      } catch (err) {
        log(`area_fonte_fetch_failed areaDocId=${areaDocId} pageId=${pageId} error=${String(err?.message || err)}`);
      }
    }

    if (parts.length === 0) return '';
    return `[CONTEXTO DA ÁREA ${shortAreaId.toUpperCase()} — instruções e fontes configuradas, fonte de verdade, consulte antes de decidir ou responder]\n${parts.join('\n\n')}\n[FIM DO CONTEXTO DA ÁREA]\n\n`;
  } catch (err) {
    log(`area_context_failed areaDocId=${areaDocId} error=${String(err?.message || err)}`);
    return '';
  }
}
const GOOGLE_APPLICATION_CREDENTIALS = process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'felipedutraapps';

let gatewayRuntimePromise = null;

async function findDistModule(predicate, expectedNames) {
  const files = await fs.readdir(OPENCLAW_DIST_DIR);
  const candidates = files.filter(name => /\.m?js$/.test(name)).sort();

  for (const file of candidates) {
    if (!predicate(file)) continue;
    const fullPath = path.join(OPENCLAW_DIST_DIR, file);
    const source = await fs.readFile(fullPath, 'utf8');
    if (expectedNames?.some(name => !source.includes(name))) continue;
    const mod = await import(pathToFileURL(fullPath).href);
    if (expectedNames?.some(name => !resolveExport(mod, name))) continue;
    return mod;
  }

  throw new Error(`openclaw_dist_module_not_found:${expectedNames?.join(',') || 'unknown'}`);
}

function resolveExport(mod, exportName) {
  if (mod?.[exportName]) return mod[exportName];
  return Object.values(mod || {}).find(value => value?.name === exportName);
}

async function getGatewayRuntime() {
  if (!gatewayRuntimePromise) {
    gatewayRuntimePromise = (async () => {
      const [
        bootstrapMod,
        clientMod,
        clientInfoMod,
      ] = await Promise.all([
        findDistModule(
          name => name.startsWith('client-bootstrap-'),
          ['resolveGatewayClientBootstrap'],
        ),
        findDistModule(
          name => /^client-(?!bootstrap-|info-|start-)/i.test(name),
          ['GatewayClient'],
        ),
        findDistModule(
          name => name.startsWith('client-info-'),
          ['GATEWAY_CLIENT_NAMES', 'GATEWAY_CLIENT_MODES'],
        ),
      ]);

      const resolveGatewayClientBootstrap = resolveExport(bootstrapMod, 'resolveGatewayClientBootstrap');
      const GatewayClient = resolveExport(clientMod, 'GatewayClient');
      const { GATEWAY_CLIENT_NAMES, GATEWAY_CLIENT_MODES } = clientInfoMod;

      if (!resolveGatewayClientBootstrap || !GatewayClient || !GATEWAY_CLIENT_NAMES || !GATEWAY_CLIENT_MODES) {
        throw new Error('openclaw_gateway_runtime_incomplete');
      }

      return {
        resolveGatewayClientBootstrap,
        GatewayClient,
        GATEWAY_CLIENT_NAMES,
        GATEWAY_CLIENT_MODES,
      };
    })();
  }
  return await gatewayRuntimePromise;
}

// Servidor local e privilegiado para capacidades administrativas estreitas da
// PULSO. O chamador recebe o cliente apenas durante a operação; autenticação e
// material do Gateway nunca atravessam para o navegador ou para o Firestore.
async function withLocalGatewayClient(run, timeoutMs = HISTORY_TIMEOUT_MS) {
  const cfg = loadConfig();
  const { resolveGatewayClientBootstrap, GatewayClient, GATEWAY_CLIENT_NAMES, GATEWAY_CLIENT_MODES } = await getGatewayRuntime();
  const bootstrap = await resolveGatewayClientBootstrap({
    config: cfg,
    gatewayUrl: undefined,
    explicitAuth: { token: undefined, password: undefined },
    env: process.env,
  });
  let readyResolve, readyReject;
  const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
  const gateway = new GatewayClient({
    url: bootstrap.url,
    token: bootstrap.auth?.token,
    password: bootstrap.auth?.password,
    preauthHandshakeTimeoutMs: bootstrap.preauthHandshakeTimeoutMs,
    clientName: GATEWAY_CLIENT_NAMES.CLI,
    clientDisplayName: 'PULSO Secure Bridge',
    clientVersion: '1',
    mode: GATEWAY_CLIENT_MODES.CLI,
    onHelloOk: () => readyResolve(),
    onConnectError: error => readyReject(error),
    onClose: (code, reason) => readyReject(new Error(`gateway closed (${code}): ${reason}`)),
  });
  try {
    gateway.start();
    await Promise.race([
      ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('gateway_ready_timeout')), Math.max(1000, timeoutMs))),
    ]);
    return await run(gateway);
  } finally {
    try { gateway.stop(); } catch {}
  }
}

function emit(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2));
}

function log(msg) {
  process.stderr.write(msg + '\n');
}

async function resolveExecutionTargetStatus(gateway, target) {
  try {
    const response = await gateway.request('node.list', {}, { timeoutMs: HISTORY_TIMEOUT_MS });
    const nodes = Array.isArray(response?.nodes) ? response.nodes : [];
    if (target.mode === 'trusted_pool') return selectTrustedExecutionTarget(target, nodes);
    if (target.mode !== 'device') {
      return { target, status: { connected: null, operable: null } };
    }
    const node = nodes.find(candidate => candidate?.nodeId === target.nodeId);
    const commands = Array.isArray(node?.commands) ? node.commands : [];
    return {
      target,
      status: {
        connected: node?.connected === true,
        operable: node?.connected === true && commands.includes('system.run'),
      },
    };
  } catch (error) {
    log(`execution_target_status_failed target=${target.deviceKey || target.mode} error=${String(error?.message || error)}`);
    const fallback = target.mode === 'trusted_pool'
      ? selectTrustedExecutionTarget(target, [])
      : { target, status: { connected: null, operable: null } };
    return fallback;
  }
}

function buildExecutionTargetContext(target, status) {
  if (target.mode !== 'device') {
    return [
      '[PULSO EXECUTION TARGET — trusted runtime metadata]',
      'trusted_pool=imac,macbook,air',
      `trusted_imac_node_id=${DEVICE_EXECUTION_TARGETS.imac.nodeId}`,
      `trusted_macbook_node_id=${DEVICE_EXECUTION_TARGETS.macbook.nodeId}`,
      `trusted_air_node_id=${DEVICE_EXECUTION_TARGETS.air.nodeId}`,
      `trusted_air_computer_node_id=${DEVICE_EXECUTION_TARGETS.air.computerNodeId}`,
      'status=no_operable_device',
      'All three of Fe\'s Macs are permanently authorized for internal PULSO work, but none is currently operable.',
      'Do not ask Fe to select a machine. Report the availability blocker and continue any work that does not require a physical computer.',
      'Requests that do not require a physical computer may proceed normally.',
      '[/PULSO EXECUTION TARGET]',
    ].join('\n');
  }
  const statusLabel = status.operable === true
    ? 'online_and_operable'
    : status.connected === false
      ? 'offline'
      : 'status_unverified';
  return [
    '[PULSO EXECUTION TARGET — trusted runtime metadata]',
    `device_key=${target.deviceKey}`,
    `node_id=${target.nodeId}`,
    `selection_source=${target.source}`,
    `status=${statusLabel}`,
    'trusted_pool=imac,macbook,air',
    `trusted_imac_node_id=${DEVICE_EXECUTION_TARGETS.imac.nodeId}`,
    `trusted_macbook_node_id=${DEVICE_EXECUTION_TARGETS.macbook.nodeId}`,
    `trusted_air_node_id=${DEVICE_EXECUTION_TARGETS.air.nodeId}`,
    `trusted_air_computer_node_id=${DEVICE_EXECUTION_TARGETS.air.computerNodeId}`,
    'fallback_authorized=true',
    `fallback_used=${target.fallbackUsed === true}`,
    'For internal PULSO work, all three canonical Macs are permanently authorized. The selected node is a preference, not a restriction. Continue the existing process on its current machine while it remains capable.',
    'If it becomes unavailable or another trusted Mac is materially better suited, switch within the trusted pool without asking Fe again; verify operability and report the machine used in the completion receipt.',
    'For shell/files/builds, call node_exec with node explicitly set to the canonical node ID (background system.run on node-host). Do not call nodes.invoke(system.run): that route may be reserved. Do not open Terminal through Computer Use.',
    'A stale session binding is not a reason to ask Fe to switch machines. Use explicit node_exec(node=...) within the trusted pool. Do not repeat a denied route, bypass access policy, or use screen control as a shell fallback.',
    'Use the computer node only when the task intrinsically requires visual observation or interaction. Announce a short exclusive window before any foreground action.',
    'This machine authorization does not authorize money movement, credential changes, external messages, public publishing, or destructive actions.',
    'Requests that do not require a physical computer may proceed normally.',
    '[/PULSO EXECUTION TARGET]',
  ].join('\n');
}

async function bindSessionExecutionTarget(gateway, sessionKey, target, status) {
  const hasOperableNode = target?.mode === 'device'
    && status?.operable === true
    && typeof target?.nodeId === 'string'
    && target.nodeId.trim().length > 0;
  // Preference is a workflow hint, not a per-turn tool-authority ceiling.
  // Remove stale execNode/execCwd and inherit the existing global route policy.
  // Node trust/approvals remain unchanged; explicit node_exec(node=...) can
  // reach another already-authorized Mac when the task requires it.
  const patch = { key: sessionKey, execHost: 'auto', execNode: null };
  const result = await gateway.request('sessions.patch', patch, { timeoutMs: HISTORY_TIMEOUT_MS });
  return {
    bound: false,
    preferenceResolved: hasOperableNode,
    execHost: 'auto',
    execNode: null,
    preferredNode: hasOperableNode ? target.nodeId : null,
    deviceKey: hasOperableNode ? target.deviceKey : null,
    gatewayResult: result,
  };
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => data += chunk);
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}

function extractTextFromMessage(message) {
  if (!message) return '';
  let text = message?.text || message?.message || '';
  if (!text && Array.isArray(message?.content)) {
    text = message.content.map(part => part?.text || '').join(' ').trim();
  }
  return typeof text === 'string' ? text.trim() : '';
}

// OpenClaw grava mensagens intermediarias com identidade de commentary na
// propria sessao. Essa marca e independente do provider e, portanto, e a
// fonte canonica para o relay de progresso. Nunca trate commentary como a
// resposta final: ela pertence apenas ao dropdown de andamento da Pulso.
// Delivery mirrors may omit channel/finality after a Gateway upgrade. Resolve
// their phase from the originating message tool call, never from prose or
// stopReason:"stop" (also present on non-final delivery mirrors).
function classifyDeliveryMirrors(items, toolFinality = new Map()) {
  for (const message of items) {
    if (!['assistant', 'agent'].includes(String(message?.role || message?.authorRole || message?.kind || '').toLowerCase())) continue;
    for (const part of Array.isArray(message?.content) ? message.content : []) {
      if (part?.type !== 'toolCall' || !/(?:^|[._])message$/.test(String(part.name || ''))) continue;
      let args = part.arguments || part.input || {};
      if (typeof args === 'string') { try { args = JSON.parse(args); } catch { continue; } }
      if (args.action !== 'send' || !part.id) continue;
      toolFinality.set(String(part.id), args.final !== false);
    }
  }
  return items.map(message => {
    const meta = message?.__openclaw || message?.openclaw || {};
    const delivery = message?.openclawDeliveryMirror || meta.openclawDeliveryMirror || {};
    const identity = String(message?.idempotencyKey || meta.idempotencyKey || '');
    const isMirror = message?.model === 'delivery-mirror' || identity.includes(':message-tool:') || delivery.kind === 'message-tool-source-reply';
    if (!isMirror) return message;
    let final = typeof delivery.final === 'boolean' ? delivery.final : undefined;
    if (final === undefined) {
      const callId = delivery.toolCallId || identity.split(':').at(-1);
      if (toolFinality.has(callId)) final = toolFinality.get(callId);
    }
    return { ...message, pulsoDeliveryPhase: final === false ? 'progress' : final === true ? 'final' : 'unknown' };
  });
}

function messageIsCommentary(message) {
  if (!message || typeof message !== 'object') return false;
  const openclawMeta = message.__openclaw || message.openclaw || {};
  const mirrorIdentity = String(openclawMeta.mirrorIdentity || message.mirrorIdentity || '');
  const channel = String(
    message.channel || message.messageChannel || openclawMeta.channel || openclawMeta.messageChannel || '',
  ).toLowerCase();
  return message.pulsoDeliveryPhase === 'progress' || channel === 'commentary' || mirrorIdentity.includes(':commentary:');
}

function terminalFailureFromMessage(message) {
  if (!message || typeof message !== 'object') return '';
  const role = String(message.role || message.authorRole || message.kind || '').toLowerCase();
  const customType = String(message.customType || message.type || '').toLowerCase();
  const text = String(message.openclawRunError?.summary || (typeof message.content === 'string' ? message.content : extractTextFromMessage(message)));
  const isTerminalCustomType = /(?:run-)?(?:failed|aborted|cancelled)(?:-before-reply)?/.test(customType);
  const isTerminalFailureText = /(?:this turn ended before a reply|all models failed|subscription usage limit|provider .* cooldown|session limit)/i.test(text);
  if (role !== 'custom' && !isTerminalCustomType) return '';
  if (!isTerminalCustomType && !isTerminalFailureText) return '';
  return text.slice(0, 1000) || customType || 'openclaw_run_failed_before_reply';
}

function findTerminalFailure(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const failure = terminalFailureFromMessage(messages[index]);
    if (failure) return failure;
  }
  return '';
}

function messageLooksInternal(message) {
  if (message?.pulsoDeliveryPhase === 'unknown') return true;
  if (!message || typeof message !== 'object') return false;
  if (message.toolCall || message.toolResult || message.partialJson) return true;
  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (!part || typeof part !== 'object') continue;
      const type = String(part.type || '').toLowerCase();
      // Arquivos e mídia são conteúdo terminal legítimo. Antes qualquer bloco
      // não textual marcava a mensagem inteira como interna, fazendo uma
      // resposta com anexo existir no OpenClaw e desaparecer na PULSO.
      if (type && !['text', 'image', 'audio', 'video', 'file', 'resource_link'].includes(type)) return true;
      if (typeof part.partialJson === 'string' && part.partialJson.trim()) return true;
      if (typeof part.toolName === 'string' && part.toolName.trim()) return true;
      if (typeof part.id === 'string' && /tool/i.test(part.id) && !part.text) return true;
    }
  }
  return false;
}

function looksLikeCorruptedPayload(text) {
  if (!text || typeof text !== 'string') return false;
  const sample = text.trim();
  if (!sample) return false;

  const hasPulsoDoc = /<pulso-doc\b[\s\S]*<\/pulso-doc>/i.test(sample);
  if (hasPulsoDoc) return false;

  const suspiciousPatterns = [
    /hookup_toggle/i,
    /ATTACH_ATTACHMENT/i,
    /compiler_toggle/i,
    /triggering_toggle/i,
    /\[PULSO_ATTACHMENTS\][\s\S]*localPath=/i,
  ];
  if (suspiciousPatterns.some(rx => rx.test(sample))) return true;
  const longWhitespace = sample.match(/\s{80,}/g);
  if (longWhitespace && longWhitespace.length > 0) return true;
  const controlChars = (sample.match(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g) || []).length;
  if (controlChars >= 3) return true;
  return false;
}

function isHumanSafeAssistantText(text) {
  if (!text || typeof text !== 'string') return false;
  const sample = text.trim();
  if (!sample) return false;
  return !looksLikeCorruptedPayload(sample);
}

// Commentary is a human-facing progress surface in PULSO. Codex/OpenClaw
// primitives belong to the private execution transcript even when they are
// mentioned inside an otherwise textual commentary message. Keep useful
// progress ("validando", "compilando", "aguardando") while refusing names,
// payloads and receipts that expose tool plumbing to the chat.
function looksLikeInternalProgressText(text) {
  if (!text || typeof text !== 'string') return false;
  const sample = text.trim();
  if (!sample) return false;
  const internalPatterns = [
    /<\/?pulso-task\b/i,
    /\b(?:toolCall|toolResult|custom_tool_call_output)\b/i,
    /\b(?:exec_command|node_exec|apply_patch|progress_card|sessions_history)\b/i,
    /\bfunctions\.[a-z0-9_]+\b/i,
    /\bScript completed\b/i,
    /\b(?:call|exec)-[a-f0-9-]{8,}\b/i,
    /"(?:command|sessionKey|toolCallId)"\s*:/i,
  ];
  return internalPatterns.some(pattern => pattern.test(sample));
}

function isHumanSafeProgressText(text) {
  return isHumanSafeAssistantText(text) && !looksLikeInternalProgressText(text);
}

function clampText(text) {
  if (typeof text !== 'string') return '';
  if (MAX_TEXT_CHARS <= 0) return text;
  return text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) : text;
}

// Ponte OpenClaw -> execucao local no app desktop Pulso/Tauri. A Lótus nunca
// executa nada sozinha: uma linha `LOCAL_ACTION:{json}` na resposta vira um
// botão clicável (openclawResult.actions) no frontend; o clique do usuário é
// a confirmação humana, e o Rust do Tauri só roda dentro do app desktop.
// Formato esperado por linha: LOCAL_ACTION:{"label":"...","riskLevel":"low|medium|high","payload":{"kind":"shell|applescript|open_url","command"|"script"|"url":"..."}}
function extractLocalActions(text) {
  if (!text || typeof text !== 'string') return { cleanedText: text, actions: [] };
  const actions = [];
  const lines = text.split('\n');
  const kept = [];
  for (const line of lines) {
    const match = line.match(/^\s*LOCAL_ACTION:(\{.*\})\s*$/);
    if (!match) {
      kept.push(line);
      continue;
    }
    try {
      const parsed = JSON.parse(match[1]);
      if (
        parsed && typeof parsed.label === 'string' && parsed.label.trim() &&
        parsed.payload && typeof parsed.payload === 'object' &&
        ['shell', 'applescript', 'open_url'].includes(parsed.payload.kind)
      ) {
        actions.push({
          label: parsed.label.trim().slice(0, 120),
          type: 'local_command',
          riskLevel: ['low', 'medium', 'high'].includes(parsed.riskLevel) ? parsed.riskLevel : 'medium',
          payload: parsed.payload,
        });
      } else {
        log(`[ADAPTER] LOCAL_ACTION ignorada: shape inválido: ${match[1]}`);
      }
    } catch (parseErr) {
      log(`[ADAPTER] LOCAL_ACTION ignorada: JSON inválido: ${parseErr?.message || parseErr}`);
    }
    // Linha da diretiva nunca aparece no texto visível, válida ou não.
  }
  return { cleanedText: kept.join('\n').trim(), actions };
}

function messageTimestampMs(message) {
  const raw = message?.createdAt ?? message?.timestamp ?? message?.time ?? null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw < 10_000_000_000 ? raw * 1000 : raw;
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === 'string' && raw.trim()) {
    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric > 0) return numeric < 10_000_000_000 ? numeric * 1000 : numeric;
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (raw && typeof raw.toMillis === 'function') return raw.toMillis();
  if (raw && typeof raw.toDate === 'function') return raw.toDate().getTime();
  return 0;
}

function messageBelongsToRequest(message, requestId) {
  if (!requestId || !message || typeof message !== 'object') return false;
  const runId = String(message?.__openclaw?.runId || message?.openclaw?.runId || message?.runId || '');
  return runId === requestId || runId.startsWith(`${requestId}:`);
}

function inferResponseMimeType(name = '', declared = '') {
  if (declared) return declared;
  const ext = path.extname(String(name)).toLowerCase();
  const byExtension = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf', '.txt': 'text/plain', '.md': 'text/markdown', '.csv': 'text/csv', '.json': 'application/json',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
    '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
    '.zip': 'application/zip', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
  return byExtension[ext] || 'application/octet-stream';
}

function isSafeExplicitOutputPath(candidate) {
  if (!candidate || !path.isAbsolute(candidate)) return false;
  const normalized = path.resolve(candidate);
  const deniedRoots = ['/root/.openclaw/secrets', '/root/.ssh', '/etc', '/proc', '/sys', '/dev'];
  return !deniedRoots.some(root => normalized === root || normalized.startsWith(`${root}/`));
}

function safeRemoteAttachmentUrl(candidate) {
  const raw = candidate?.url || candidate?.downloadUrl || candidate?.publicUrl
    || (String(candidate?.uri || '').startsWith('http') ? candidate.uri : null);
  if (!raw) return null;
  try {
    const parsed = new URL(String(raw));
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function collectAssistantAttachmentCandidates(message, text = '') {
  const candidates = [];
  const push = (candidate) => {
    if (!candidate || typeof candidate !== 'object') return;
    candidates.push(candidate);
  };

  for (const attachment of Array.isArray(message?.attachments) ? message.attachments : []) push(attachment);
  for (const file of Array.isArray(message?.files) ? message.files : []) push(file);
  for (const part of Array.isArray(message?.content) ? message.content : []) {
    const type = String(part?.type || '').toLowerCase();
    if (['image', 'audio', 'video', 'file', 'resource_link'].includes(type)) push(part);
    if (type === 'attachment' && part.attachment && typeof part.attachment === 'object') push({ ...part.attachment, name: part.attachment.name || part.attachment.label });
  }

  const markdownLink = /\[[^\]]+\]\((file:\/\/[^)]+|\/[^)]+)\)/g;
  let match;
  while ((match = markdownLink.exec(text)) !== null) {
    const raw = match[1].startsWith('file://') ? decodeURIComponent(new URL(match[1]).pathname) : decodeURIComponent(match[1]);
    push({ path: raw, name: path.basename(raw) });
  }

  const seen = new Set();
  return candidates.filter(candidate => {
    const identity = String(candidate.id || candidate.path || candidate.localPath || candidate.uri || candidate.url || candidate.name || JSON.stringify(candidate));
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

// Legacy OpenClaw replies may expose a generated file as a standalone
// `MEDIA:./relative/path` line instead of structured attachment metadata.
// PULSO must materialize that exact file and remove the transport directive
// from the human-facing text. Only paths inside the workspace or the managed
// outbound directory are accepted; traversal and arbitrary filesystem paths
// remain rejected.
function extractNativeMediaDirectives(text = '', workspaceRoot = '/root/.openclaw/workspace') {
  if (typeof text !== 'string' || !text.trim()) return { text: text || '', attachments: [] };
  const allowedRoots = [path.resolve(workspaceRoot), path.resolve('/root/.openclaw/media/outbound')];
  const attachments = [];
  const kept = [];
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*MEDIA:\s*(.+?)\s*$/i);
    if (!match) {
      kept.push(line);
      continue;
    }
    let raw = match[1].trim();
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      raw = raw.slice(1, -1).trim();
    }
    if (!raw || /^(?:https?:|data:|blob:|file:)/i.test(raw)) {
      kept.push(line);
      continue;
    }
    const candidatePath = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(workspaceRoot, raw);
    const allowed = allowedRoots.some(root => candidatePath === root || candidatePath.startsWith(`${root}${path.sep}`));
    if (!allowed || raw.split(/[\\/]+/).includes('..')) {
      kept.push(line);
      continue;
    }
    attachments.push({ path: candidatePath, name: path.basename(candidatePath) });
  }
  return {
    text: kept.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    attachments,
  };
}

// Screenshots displayed by OpenClaw are recorded as tool results, not as
// attachments on the final assistant message. Keep those sanitized outbound
// files attached to the same request so PULSO mirrors what Fe can see in the
// OpenClaw conversation instead of delivering only the accompanying text.
function collectVisibleRunAttachmentCandidates(messages) {
  const candidates = [];
  const pushPath = (localPath) => {
    if (typeof localPath !== 'string' || !localPath.trim()) return;
    const normalized = path.resolve(localPath.trim());
    const outboundRoot = path.resolve('/root/.openclaw/media/outbound');
    if (normalized !== outboundRoot && !normalized.startsWith(`${outboundRoot}${path.sep}`)) return;
    candidates.push({ path: normalized, name: path.basename(normalized) });
  };

  for (const message of Array.isArray(messages) ? messages : []) {
    const role = String(message?.role || message?.authorRole || message?.kind || '').toLowerCase();
    if (!['assistant', 'agent', 'toolresult', 'tool_result', 'tool'].includes(role)) continue;

    // Current-source replies own their staged files via openclawDelivery.
    // New Gateway transcripts expose generated media as a stable artifactId plus
    // a Gateway-relative URL. Preserve that reference for an authenticated
    // artifacts.download call; never fetch an arbitrary relative path directly.
    const deliveryMedia = message?.openclawDelivery?.mediaUrls;
    for (const localPath of Array.isArray(deliveryMedia) ? deliveryMedia : []) pushPath(localPath);

    // Tool output is evidence, not an instruction to publish paths embedded in source/logs.
    const assistantText = ['assistant', 'agent'].includes(role) ? extractTextFromMessage(message) : '';
    for (const candidate of collectAssistantAttachmentCandidates(message, assistantText)) {
      const explicitPath = candidate?.localPath || candidate?.path
        || (String(candidate?.uri || '').startsWith('file://') ? decodeURIComponent(new URL(candidate.uri).pathname) : '');
      if (explicitPath) pushPath(explicitPath);
      else if (safeRemoteAttachmentUrl(candidate)) candidates.push(candidate);
      else if (typeof candidate?.artifactId === 'string'
        && candidate.artifactId.trim()
        && /^\/api\/chat\/media\/outgoing\//.test(String(candidate.url || candidate.openUrl || ''))) {
        candidates.push({
          ...candidate,
          artifactId: candidate.artifactId.trim(),
          gatewayRelativeUrl: String(candidate.url || candidate.openUrl),
        });
      }
      else if (candidate.type === 'image' && /^image\/(png|jpeg|webp|gif)$/.test(candidate.mimeType || '')
        && typeof candidate.data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(candidate.data)
        && candidate.data.length <= MAX_RESPONSE_ATTACHMENT_BYTES * 4 / 3) {
        candidates.push({ ...candidate, name: `inline-${createHash('sha256').update(candidate.data).digest('hex').slice(0, 20)}.${candidate.mimeType.split('/')[1]}` });
      }
    }

    // Native login tools return QR images inside Markdown, rather than files.
    const inlineImages = /^\s*!\[[^\]]*\]\(data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})\)\s*$/g;
    for (const match of extractTextFromMessage(message).matchAll(inlineImages)) {
      if (match[2].length > MAX_RESPONSE_ATTACHMENT_BYTES * 4 / 3) continue;
      candidates.push({ type: 'image', mimeType: match[1], data: match[2], name: `inline-${createHash('sha256').update(match[2]).digest('hex').slice(0, 20)}.${match[1].split('/')[1]}` });
    }

    // Only a standalone native screenshot receipt, never quoted code or a log.
    const screenshot = extractTextFromMessage(message).match(/^\[Screenshot saved to "([^"\n]+)"\. A sanitized outbound copy is ready at this path for explicit sharing\.\]$/);
    if (screenshot) pushPath(screenshot[1]);
  }

  const seen = new Set();
  return candidates.filter(candidate => {
    const identity = String(candidate.artifactId || candidate.data || candidate.path || candidate.localPath || candidate.url || candidate.uri || candidate.name || '');
    if (!identity || seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function gatewayHttpOrigin(gatewayUrl) {
  const parsed = new URL(String(gatewayUrl || ''));
  if (parsed.protocol === 'ws:') parsed.protocol = 'http:';
  else if (parsed.protocol === 'wss:') parsed.protocol = 'https:';
  else if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('unsupported_gateway_url');
  parsed.pathname = '/';
  parsed.search = '';
  parsed.hash = '';
  return parsed;
}

async function materializeGatewayArtifactCandidates(gateway, sessionKey, candidates, gatewayUrl, fetchImpl = fetch) {
  const resolved = [];
  const failures = [];
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (!candidate?.artifactId) {
      resolved.push(candidate);
      continue;
    }
    try {
      const download = await gateway.request('artifacts.download', {
        sessionKey,
        artifactId: candidate.artifactId,
      }, { timeoutMs: HISTORY_TIMEOUT_MS });
      const artifact = download?.artifact || {};
      const mimeType = String(artifact.mimeType || candidate.mimeType || candidate.mime || 'application/octet-stream').toLowerCase();
      const name = sanitizeFilename(artifact.title || candidate.name || candidate.fileName || `artifact-${candidate.artifactId}`);
      let data = typeof download?.data === 'string' ? download.data : '';
      let sizeBytes = Number(artifact.sizeBytes || candidate.sizeBytes || 0) || 0;
      if (!data) {
        if (typeof download?.url !== 'string' || !download.url) throw new Error('artifact_download_url_missing');
        const sourceUrl = new URL(download.url, gatewayHttpOrigin(gatewayUrl)).toString();
        const response = await fetchImpl(sourceUrl, { signal: AbortSignal.timeout(ATTACHMENT_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`artifact_download_http_${response.status}`);
        const responseType = String(response.headers.get('content-type') || mimeType).split(';')[0].trim().toLowerCase();
        const declaredLength = Number(response.headers.get('content-length') || 0);
        if (declaredLength > MAX_RESPONSE_ATTACHMENT_BYTES) throw new Error('artifact_download_too_large');
        const bytes = Buffer.from(await response.arrayBuffer());
        if (!bytes.length || bytes.length > MAX_RESPONSE_ATTACHMENT_BYTES) throw new Error('artifact_download_invalid_size');
        if (mimeType.startsWith('image/') && !responseType.startsWith('image/')) throw new Error('artifact_download_mime_mismatch');
        data = bytes.toString('base64');
        sizeBytes = bytes.length;
      }
      resolved.push({
        ...candidate,
        id: candidate.id || candidate.artifactId,
        name,
        mimeType,
        sizeBytes,
        data,
        url: undefined,
        openUrl: undefined,
        gatewayRelativeUrl: undefined,
      });
    } catch (error) {
      failures.push({
        artifactId: candidate.artifactId,
        name: candidate.name || candidate.fileName || null,
        reason: String(error?.message || error),
      });
    }
  }
  return { resolved, failures };
}

async function persistAssistantAttachments(message, text, { contextId, requestId }, dependencies = {}) {
  const candidates = collectAssistantAttachmentCandidates(message, text);
  if (!candidates.length) return { attachments: [], failures: [], expected: 0 };
  const StorageCtor = Object.prototype.hasOwnProperty.call(dependencies, 'StorageCtor')
    ? dependencies.StorageCtor
    : await getStorageCtor();
  if (!StorageCtor) {
    log('assistant_attachment_upload_skipped storage_unavailable');
    return {
      attachments: [],
      failures: candidates.map((candidate, index) => ({
        name: sanitizeFilename(candidate?.name || candidate?.fileName || `arquivo-${index + 1}`),
        reason: 'storage_unavailable',
      })),
      expected: candidates.length,
    };
  }
  const fetchImpl = dependencies.fetchImpl || fetch;
  const maxBytes = dependencies.maxBytes || MAX_RESPONSE_ATTACHMENT_BYTES;
  const storage = new StorageCtor({ keyFilename: GOOGLE_APPLICATION_CREDENTIALS, projectId: GOOGLE_CLOUD_PROJECT });
  const bucketName = `${GOOGLE_CLOUD_PROJECT}.firebasestorage.app`;
  const bucket = storage.bucket(bucketName);
  const output = [];
  const failures = [];

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    const remoteUrl = safeRemoteAttachmentUrl(candidate);
    const name = sanitizeFilename(candidate.name || candidate.fileName || (candidate.path ? path.basename(candidate.path) : '') || `arquivo-${index + 1}`);
    const mimeType = inferResponseMimeType(name, candidate.mimeType || candidate.mime || '');
    const type = inferAttachmentType(mimeType, name);
    let localPath = candidate.localPath || candidate.path || (String(candidate.uri || '').startsWith('file://') ? decodeURIComponent(new URL(candidate.uri).pathname) : null);
    let removeAfterUpload = false;
    if (remoteUrl) {
      try {
        const response = await fetchImpl(remoteUrl, { signal: AbortSignal.timeout(ATTACHMENT_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`remote_http_${response.status}`);
        const declaredLength = Number(response.headers.get('content-length') || 0);
        if (declaredLength > maxBytes) throw new Error('remote_too_large');
        const bytes = Buffer.from(await response.arrayBuffer());
        if (!bytes.length || bytes.length > maxBytes) throw new Error('remote_invalid_size');
        await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
        localPath = path.join(DOWNLOAD_DIR, `${Date.now()}-remote-${index}-${name}`);
        await fs.writeFile(localPath, bytes);
        removeAfterUpload = true;
      } catch (error) {
        failures.push({ name, reason: String(error?.message || error) });
        continue;
      }
    }
    if (!localPath && typeof candidate.data === 'string' && candidate.data) {
      await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
      localPath = path.join(DOWNLOAD_DIR, `${Date.now()}-response-${index}-${name}`);
      await fs.writeFile(localPath, Buffer.from(candidate.data, 'base64'));
      removeAfterUpload = true;
    }
    if (!isSafeExplicitOutputPath(localPath)) {
      failures.push({ name, reason: 'unsafe_or_missing_source' });
      continue;
    }

    try {
      const stat = await fs.stat(localPath);
      if (!stat.isFile() || !stat.size || stat.size > maxBytes) {
        log(`assistant_attachment_rejected ${JSON.stringify({ name, sizeBytes: stat.size, reason: 'size_or_type' })}`);
        failures.push({ name, reason: 'invalid_size_or_type', sizeBytes: stat.size });
        continue;
      }
      if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mimeType)) {
        try {
          await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-xerror', '-i', localPath, '-frames:v', '1', '-f', 'null', '-'], { timeout: ATTACHMENT_TIMEOUT_MS });
        } catch { throw new Error('invalid_image_payload'); }
      }
      const token = randomUUID();
      const objectPath = `pulso/chats/${sanitizeFilename(contextId || 'sem-contexto')}/assistant/${sanitizeFilename(requestId || randomUUID())}/${randomUUID()}_${name}`;
      await bucket.upload(localPath, {
        destination: objectPath,
        resumable: stat.size > 5 * 1024 * 1024,
        metadata: {
          contentType: mimeType,
          metadata: { firebaseStorageDownloadTokens: token },
        },
      });
      const url = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(objectPath)}?alt=media&token=${token}`;
      output.push({ id: `response-${requestId}-${index}`, name, type, mimeType, url, sizeBytes: stat.size, createdAt: new Date().toISOString(), status: 'ready' });
      log(`assistant_attachment_uploaded ${JSON.stringify({ name, type, mimeType, sizeBytes: stat.size, objectPath })}`);
    } catch (error) {
      log(`assistant_attachment_upload_failed ${JSON.stringify({ name, error: String(error?.message || error) })}`);
      failures.push({ name, reason: String(error?.message || error) });
    } finally {
      if (removeAfterUpload && localPath) await fs.unlink(localPath).catch(() => {});
    }
  }
  return { attachments: output, failures, expected: candidates.length };
}

function attachmentDeliveryWarning(text, failures = []) {
  if (!failures.length) return text;
  const names = failures.map(item => item?.name).filter(Boolean).slice(0, 5);
  const suffix = `Não consegui entregar ${failures.length} anexo${failures.length === 1 ? '' : 's'} desta resposta${names.length ? ` (${names.join(', ')})` : ''}. ${text ? 'O texto foi preservado. ' : ''}A entrega dos arquivos não foi confirmada.`;
  return `${text}${text ? '\n\n' : ''}${suffix}`;
}

function reconcileAssistantDelivery(text, attachments = [], failures = [], terminalFailure = '') {
  // A diagnostic notice is not a response and must never turn a failed run green.
  const hasResponse = Boolean(text?.trim() || attachments.length);
  const baseText = text || (terminalFailure
    ? 'Esta tentativa foi interrompida antes de entregar uma resposta. O pedido permanece pendente.'
    : (!hasResponse ? 'A resposta não foi concluída. O pedido permanece pendente.' : ''));
  return { hasResponse, text: hasResponse ? attachmentDeliveryWarning(baseText, failures)
    : [baseText, attachmentDeliveryWarning('', failures)].filter(Boolean).join('\n\n') };
}

function looksTruncatedOrIncomplete(text) {
  if (!text || typeof text !== 'string') return false;
  const sample = text.trim();
  if (!sample) return false;
  if (/(?:^|\n)\.\.\.\(truncated\)\.\.\.\s*$/i.test(sample)) return true;
  if (/(?:…|\.\.\.)\(truncated\)(?:…|\.\.\.)\s*$/i.test(sample)) return true;
  if (/\[OpenClaw truncated[^\]]*\]\s*$/i.test(sample)) return true;
  if (/^\[(?:chat\.history|sessions_history) omitted: message too large\]$/i.test(sample)) return true;
  if (/^Esta resposta ficou grande demais para ser carregada integralmente neste hist[oó]rico\.?$/i.test(sample)) return true;
  const hasPulsoDocOpen = /<pulso-doc\b/i.test(sample);
  const hasPulsoDocClose = /<\/pulso-doc>/i.test(sample);
  return hasPulsoDocOpen && !hasPulsoDocClose;
}

function shouldSuppressVisibleProgress(source = '') {
  return !VISIBLE_PROGRESS_ENABLED || source === 'pulso_worker_bootstrap';
}

function isHistoryOmissionMarker(text) {
  return /^\s*\[(?:chat\.history|sessions_history) omitted: message too large\]\s*$/i.test(String(text || ''));
}

async function recoverOversizedHistoryMessage(gateway, sessionKey, message) {
  const text = extractTextFromMessage(message);
  // New OpenClaw display projections also cap text inline, with metadata.
  // Hydrate the canonical message before judging document completeness.
  const projected = message?.__openclaw?.truncated === true || message?.truncated === true;
  if (!projected && !isHistoryOmissionMarker(text) && !looksTruncatedOrIncomplete(text)) return message;
  const messageId = message?.messageId || message?.id || message?.__openclaw?.id || message?.openclaw?.id;
  if (!messageId) return message;
  try {
    const result = await gateway.request(
      'chat.message.get',
      { sessionKey, messageId, maxChars: HISTORY_MESSAGE_MAX_CHARS },
      { timeoutMs: HISTORY_TIMEOUT_MS },
    );
    const recovered = result?.message || result?.payload?.message;
    const recoveredText = extractTextFromMessage(recovered);
    if (recovered && recoveredText && !isHistoryOmissionMarker(recoveredText) && !looksTruncatedOrIncomplete(recoveredText) && recovered?.__openclaw?.truncated !== true && recovered?.truncated !== true) {
      log(`chat.message.get recovered oversized history item ${messageId}`);
      return message.pulsoDeliveryPhase ? { ...recovered, pulsoDeliveryPhase: message.pulsoDeliveryPhase } : recovered;
    }
  } catch (error) {
    log(`chat.message.get failed for ${messageId}: ${String(error?.message || error)}`);
  }
  return message;
}

function hasCompleteAssistantText(text) {
  return Boolean(text && text.trim() && !looksTruncatedOrIncomplete(text));
}

function messageConfirmsYieldedNativeContinuation(message) {
  const role = String(message?.role || message?.authorRole || message?.kind || '').toLowerCase();
  const toolName = String(message?.toolName || message?.name || '');
  if (role !== 'toolresult' || !/(?:^|[._])sessions_yield$/i.test(toolName)) return false;
  const text = extractTextFromMessage(message);
  if (!text) return false;
  try {
    return JSON.parse(text)?.status === 'yielded';
  } catch {
    return /["']status["']\s*:\s*["']yielded["']/i.test(text);
  }
}

function hasYieldedNativeContinuation(messages = []) {
  return messages.some(messageConfirmsYieldedNativeContinuation);
}

function shouldEnterTerminalGrace({ sawCompletionEvent, awaitingNativeContinuation }) {
  return Boolean(sawCompletionEvent && !awaitingNativeContinuation);
}

// `hasText` evita um falso terminal: um `state:"final"` solto pode chegar
// antes de qualquer resposta (visto no log, com textLen:0, inclusive num run
// que terminou em erro). Quando isso acordava o eventDone cedo, o laço de
// polling saía quase imediatamente e parava de colher os comentários de
// andamento via chat.history — era essa a causa das respostas chegarem
// "secas", sem o processo que o Fe acompanhava. Fase de lifecycle continua
// valendo sozinha; `state` solto só vale com resposta já formada.
function isTerminalRunEvent({ stream, phase, state, hasText = false }) {
  const normalizedStream = String(stream || '').toLowerCase();
  const normalizedPhase = String(phase || '').toLowerCase();
  const normalizedState = String(state || '').toLowerCase();
  const terminalPhase = /^(?:end|done|completed|failed|aborted|cancelled|canceled)$/;
  const terminalState = /^(?:final|done|completed|failed|aborted|cancelled|canceled)$/;
  return (
    (normalizedStream === 'lifecycle' && terminalPhase.test(normalizedPhase))
    || (hasText && terminalState.test(normalizedState))
  );
}

function sanitizeFilename(name = 'attachment.bin') {
  return String(name).replace(/[^a-zA-Z0-9._-]+/g, '_');
}

function inferBucketName(att) {
  return att.bucket || att.bucketName || `${GOOGLE_CLOUD_PROJECT}.firebasestorage.app`;
}

function inferAttachmentType(mimeType = '', name = '') {
  const lowerMime = String(mimeType || '').toLowerCase();
  const lowerName = String(name || '').toLowerCase();

  if (lowerMime.startsWith('image/')) return 'image';
  if (lowerMime === 'application/pdf') return 'pdf';
  if (lowerMime.startsWith('audio/')) return 'audio';
  if (lowerMime.startsWith('video/')) return 'video';

  if (/\.(png|jpg|jpeg|gif|webp|svg|bmp|heic|heif)$/.test(lowerName)) return 'image';
  if (/\.(pdf)$/.test(lowerName)) return 'pdf';
  if (/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/.test(lowerName)) return 'audio';
  if (/\.(mp4|mov|avi|mkv|webm|m4v)$/.test(lowerName)) return 'video';

  return 'file';
}

let StorageCtorPromise = null;
async function getStorageCtor() {
  if (!StorageCtorPromise) {
    StorageCtorPromise = import('@google-cloud/storage')
      .then(mod => mod.Storage)
      .catch(() => null);
  }
  return StorageCtorPromise;
}

function deriveContextStoragePath(storagePath, contextId) {
  if (!storagePath || !contextId) return null;
  const match = String(storagePath).match(/^pulso\/chats\/req_[^/]+\/attachments\/(.+)$/);
  if (!match) return null;
  return `pulso/chats/${contextId}/attachments/${match[1]}`;
}

async function downloadFromStorage(att, index, contextId = '') {
  const storagePath = att.storageRef || att.storagePath || att.path || null;
  const StorageCtor = await getStorageCtor();
  if (!StorageCtor) return null;
  const bucketName = inferBucketName(att);
  const storage = new StorageCtor({ keyFilename: GOOGLE_APPLICATION_CREDENTIALS, projectId: GOOGLE_CLOUD_PROJECT });
  await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
  const candidatePaths = storagePath ? [storagePath] : [];
  const derived = deriveContextStoragePath(storagePath, contextId);
  if (derived && derived !== storagePath) candidatePaths.push(derived);

  // O front cria o request imediatamente com uma URL `blob:` local e conclui
  // o upload logo depois. Em alguns pedidos o Firestore não recebe o
  // `storageRef`, embora o arquivo exista no caminho canônico do chat. Uma URL
  // blob não pode ser baixada fora do navegador; derive então o caminho pelo
  // contrato de upload usando o id e o nome já presentes no anexo.
  if (contextId && att.id) {
    const canonicalName = `${sanitizeFilename(att.id)}_${sanitizeFilename(att.name || att.filename || `attachment-${index + 1}`)}`;
    const canonicalPath = `pulso/chats/${contextId}/attachments/${canonicalName}`;
    if (!candidatePaths.includes(canonicalPath)) candidatePaths.push(canonicalPath);
  }

  if (candidatePaths.length === 0) return null;

  let lastError = null;
  for (const candidatePath of candidatePaths) {
    try {
      const name = sanitizeFilename(att.name || att.filename || path.basename(candidatePath) || `attachment-${index + 1}`);
      const target = path.join(DOWNLOAD_DIR, `${Date.now()}-${index}-${name}`);
      await storage.bucket(bucketName).file(candidatePath).download({ destination: target });
      return target;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('storage_download_failed');
}

async function downloadFromUrl(att, index) {
  const url = att.url || att.downloadUrl || att.publicUrl || att.sourceUrl || null;
  if (!url || String(url).startsWith('blob:')) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ATTACHMENT_TIMEOUT_MS);
  try {
    const response = await fetch(url, { redirect: 'follow', signal: controller.signal });
    if (!response.ok) throw new Error(`http_${response.status}`);
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (!buffer.length) throw new Error('empty_response_body');
    if (buffer.length > MAX_ATTACHMENT_BYTES) throw new Error(`attachment_too_large:${buffer.length}`);
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
      throw new Error(`unexpected_content_type:${contentType}`);
    }
    await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
    const name = sanitizeFilename(att.name || att.filename || `attachment-${index + 1}`);
    const target = path.join(DOWNLOAD_DIR, `${Date.now()}-${index}-${name}`);
    await fs.writeFile(target, buffer);
    return { localPath: target, bytes: buffer.length, contentType };
  } finally {
    clearTimeout(timeout);
  }
}

async function resolvePulsoAttachments(inputData) {
  const raw = Array.isArray(inputData?.attachments) ? inputData.attachments : [];
  const contextId = inputData?.contextId || inputData?.conversationId || '';
  const resolved = [];
  for (let index = 0; index < raw.length; index += 1) {
    const att = raw[index];
    if (!att || typeof att !== 'object') continue;
    if (att.status && att.status !== 'ready') continue;
    if (att.availableToLotus === false) continue;
    const mimeType = att.mimeType || att.mime || 'application/octet-stream';
    const name = att.name || att.filename || `attachment-${index + 1}`;
    const type = inferAttachmentType(mimeType, name);
    let localPath = null;
    let downloadBytes = 0;
    let resolvedContentType = mimeType;
    let deliverySource = null;
    let lastError = null;
    try {
      const downloaded = await downloadFromUrl(att, index);
      if (downloaded?.localPath) {
        localPath = downloaded.localPath;
        downloadBytes = downloaded.bytes || 0;
        resolvedContentType = downloaded.contentType || mimeType;
        deliverySource = 'url';
      }
    } catch (err) {
      lastError = err;
    }
    if (!localPath) {
      try {
        localPath = await downloadFromStorage(att, index, contextId);
        if (localPath) {
          const stat = await fs.stat(localPath);
          downloadBytes = stat.size;
          deliverySource = 'storageRef';
        }
      } catch (storageErr) {
        lastError = storageErr;
      }
    }
    if (!localPath) {
      log(`attachment_resolution_failed ${JSON.stringify({ name, mimeType, type, urlPresent: Boolean(att.url), storageRefPresent: Boolean(att.storageRef || att.storagePath || att.path), error: String(lastError?.message || lastError || 'unknown') })}`);
      continue;
    }
    resolved.push({
      type,
      name,
      mimeType,
      localPath,
      sizeBytes: downloadBytes,
      resolvedContentType,
      deliverySource,
      original: att,
    });
  }
  return resolved;
}

async function prepareAttachmentForGateway(att, index) {
  if ((att.sizeBytes || 0) <= MAX_ATTACHMENT_BYTES) return att;
  if (att.type !== 'image') {
    throw new Error(`attachment_too_large:${att.sizeBytes || 0}`);
  }

  // Fotos 16-bit/PNG vindas do iPhone podem ultrapassar o limite do RPC
  // mesmo tendo dimensões perfeitamente úteis para leitura visual. Mantemos
  // o original no Storage e criamos apenas uma cópia JPEG temporária para o
  // Gateway, com a maior aresta limitada e sem alterar a proporção.
  const convertedPath = path.join(DOWNLOAD_DIR, `${Date.now()}-${index}-gateway.jpg`);
  await execFileAsync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', att.localPath,
    '-vf', `scale=${GATEWAY_IMAGE_MAX_EDGE}:${GATEWAY_IMAGE_MAX_EDGE}:force_original_aspect_ratio=decrease`,
    '-frames:v', '1', '-q:v', '3', convertedPath,
  ], { timeout: ATTACHMENT_TIMEOUT_MS });
  const stat = await fs.stat(convertedPath);
  if (!stat.size || stat.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`attachment_too_large_after_image_conversion:${stat.size || 0}`);
  }
  log(`attachment_optimized_for_gateway ${JSON.stringify({ originalBytes: att.sizeBytes || 0, gatewayBytes: stat.size })}`);
  return {
    ...att,
    localPath: convertedPath,
    sizeBytes: stat.size,
    resolvedContentType: 'image/jpeg',
    gatewayFileName: `${path.parse(att.name || `attachment-${index + 1}`).name}.jpg`,
  };
}

function buildGatewayAttachments(resolvedAttachments) {
  return resolvedAttachments.map(async (originalAtt, index) => {
    if (!(await fs.stat(originalAtt.localPath)).size) throw new Error('empty_payload');
    if (originalAtt.type === 'image') {
      await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-xerror', '-i', originalAtt.localPath, '-frames:v', '1', '-f', 'null', '-'], { timeout: ATTACHMENT_TIMEOUT_MS });
    }
    const att = await prepareAttachmentForGateway(originalAtt, index);
    return {
    type: att.type === 'image' ? 'image' : 'file',
    mimeType: att.resolvedContentType || att.mimeType || 'application/octet-stream',
    fileName: att.gatewayFileName || att.name,
    content: (await fs.readFile(att.localPath)).toString('base64'),
    sizeBytes: att.sizeBytes,
    metadata: {
      originalType: att.type || null,
      originalMimeType: att.mimeType || null,
      deliverySource: att.deliverySource || null,
      originalName: att.original?.name || att.original?.filename || null,
      originalId: att.original?.id || null,
      storagePath: att.original?.storagePath || att.original?.storageRef || att.original?.path || null,
      sourceUrl: att.original?.url || att.original?.downloadUrl || att.original?.publicUrl || att.original?.sourceUrl || null,
    },
    };
  });
}

function isRecoverableThreadClaim(failure, finalText, attempt, observedWork = false) {
  if (finalText || attempt || observedWork) return false;
  return /Codex thread [\w-]+ is claimed by active work; stop it first\./i.test(failure)
    || /Codex parent-local inference transport failed; retry on a fresh connection/i.test(failure);
}

async function rotateRejectedThread(gateway, input, sessionKey, binding) {
  // Admission was rejected: never stop or steal the predecessor's thread.
  // Preserve the account and the full request; rotate only the chat binding.
  const entry = binding?.gatewayResult?.entry;
  if (!input.contextId || !input.requestId || !entry?.authProfileOverride || !entry?.modelProvider || !entry?.model) throw new Error('claim_recovery_identity_unproven');
  const base = 'workspaces/felipe_dutra';
  const docPath = `${base}/pulso_sessions/${input.contextId}`;
  const token = await getFirestoreAccessToken();
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/${docPath}`, {headers:{Authorization:`Bearer ${token}`}});
  if (!res.ok) throw new Error('claim_recovery_mapping_unavailable');
  const doc = await res.json();
  if (firestoreFieldsToJs(doc.fields).openclawSessionKey !== sessionKey) throw new Error('claim_recovery_mapping_changed');
  const successor = sessionKey.replace(/:reset:.*$/, '') + ':reset:claim-' + createHash('sha256').update(input.requestId).digest('hex').slice(0,16);
  const patch = await gateway.request('sessions.patch', {key:successor, model:`${entry.modelProvider}/${entry.model}@${entry.authProfileOverride}`, thinkingLevel:entry.thinkingLevel || 'medium'}, {timeoutMs:HISTORY_TIMEOUT_MS});
  if (patch?.entry?.authProfileOverride !== entry.authProfileOverride) throw new Error('claim_recovery_profile_not_verified');
  await patchFirestoreDocument(docPath, {openclawSessionKey:successor,recoveryPredecessorSessionKey:sessionKey,recoveryReason:'Executor rejected admission or failed inference before work; isolated successor, no predecessor stop'}, doc.updateTime);
  await patchFirestoreDocument(`${base}/pulso_requests/${input.requestId}`, {openclawSessionKey:successor,claimRecoveryPredecessor:sessionKey});
  return {...input,openclawSessionKey:successor,idempotencyKey:`${input.idempotencyKey || input.requestId}:claim-recovery:1`,claimRecoveryAttempt:1};
}

async function runTaskContinuation(input, remainingMs, {admissionRetry=false}={}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [new URL(import.meta.url).pathname], {
      env: { ...process.env, PULSO_TASK_CONTINUATION_ATTEMPT: admissionRetry ? (process.env.PULSO_TASK_CONTINUATION_ATTEMPT||'0') : '1' },
      stdio: ['pipe', 'pipe', 'pipe'], timeout: Math.max(1, remainingMs - 10000), killSignal: 'SIGTERM',
    });
    let output = '';
    child.stdout.on('data', chunk => {
      output += chunk;
      if (output.length > 4000000) { child.kill(); reject(new Error('continuation_output_limit')); }
    });
    child.stderr.on('data', chunk => process.stderr.write(chunk));
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) return reject(new Error('continuation_process_failed'));
      try { resolve(JSON.parse(output.trim())); } catch { reject(new Error('continuation_invalid_result')); }
    });
    child.stdin.on('error', reject);
    child.stdin.end(JSON.stringify(input));
  });
}

// Visible status may say thinking; timers never author human messages.
function isVisibleProgressPayload({phase, text}) {
  return ['commentary', 'error', 'timeout', 'interrupted', 'blocked', 'awaiting_user'].includes(phase)
    && Boolean(String(text || '').trim())
    && !/^sinal de vida\s*:/i.test(String(text || '').trim())
    && !/^(?:model|thinking|writing|start|end|finishing)$/i.test(String(text || '').trim());
}

function normalizePresenceMode(input) {
  return input.mode === 'presence' || input.originMode === 'presence' || input.context?.originMode === 'presence'
    ? { ...input, mode: 'presence' } : input;
}

async function main({authorityReader=readClientProfileDocument,deterministicExecutor=executeCallRequest,readInput=readStdin}={}) {
  let requestedSessionKey = 'agent:main:main';
  let contextId = '';
  let responseIdleMs = RESPONSE_IDLE_MS;
  let gateway = null;
  let appliedModelSelection = null;
  let syncedModelState = null;
  let executionTarget = { mode: 'auto' };
  let executionTargetStatus = { connected: null, operable: null };
  let executionBinding = null;
  const writeProgress = createOrderedProgressWriter(writeProgressUpdate);
  let liveProgressDocumentId = '';
  let inputData = {};
  let clientProfileScope = null;
  let canonicalModelProfile = null;
  let admissionConfirmed = false;
  const adapterStartedAt = Date.now();
  const continuationAttempt = Number(process.env.PULSO_TASK_CONTINUATION_ATTEMPT || 0);
  let suppressVisibleProgress = true;
  try {
    const raw = (await readInput()).trim();
    if (!raw) throw new Error('Empty stdin');
    inputData = normalizePresenceMode(JSON.parse(raw));
    inputData = await enforceRuntimeAuthority(inputData,{readDocument:authorityReader});
    contextId = inputData.contextId || inputData.conversationId || '';
    // Validate before deterministic actions, attachments or Gateway admission.
    // The profile envelope is only a selector: authority is read server-side.
    clientProfileScope = inputData.runtimeAuthority?.personalIsolation===true ? {isClient:false,isPersonal:true,profileId:'nati',profileBlock:'',reusableContext:null} : await resolveClientProfileContext(inputData, { readDocument: readClientProfileDocument });
    if (clientProfileScope.isClient) {
      canonicalModelProfile = await readClientProfileDocument(`workspaces/felipe_dutra/pulso_client_profiles/${clientProfileScope.profileId}`);
      if (!canonicalModelProfile?.modelBindings?.some(b=>Array.isArray(b.modelIds)&&b.modelIds.length)) throw Error('profile_model_not_registered:associe uma conta em configurações do negócio para conversar');
      inputData = { ...inputData, profileId: clientProfileScope.profileId,
        openclawSessionKey: clientProfileScope.sessionKey,
        clientProfile: clientProfileScope.profileSnapshot,
        context: { ...inputData.context, clientProfile: clientProfileScope.profileSnapshot,
          reusableContext: clientProfileScope.reusableContext } };
    }
    requestedSessionKey = inputData.openclawSessionKey || inputData.handoff?.openclawSessionKey || inputData.sessionKey || 'agent:main:main';
    const deterministicCallResult = inputData.runtimeAuthority?.source==='public_canonical_scope'||inputData.runtimeAuthority?.personalIsolation===true ? null : await deterministicExecutor(inputData);
    if (deterministicCallResult) {
      emit(deterministicCallResult);
      return;
    }
    suppressVisibleProgress = shouldSuppressVisibleProgress(inputData.source);
    executionTarget = inputData.runtimeAuthority?.personalIsolation===true ? {mode:'remote',scope:'personal-isolated'} : await resolveExecutionTarget(inputData.executionTarget, inputData.requestId);
    // No modo oral, o histórico já está correlacionado por IDs capturados antes
    // do envio. Não precisamos impor os 12–45 s de silêncio usados para tarefas
    // longas; uma resposta estável por 1,8 s pode voltar imediatamente à voz.
    responseIdleMs = inputData.mode === 'presence' ? 1800 : RESPONSE_IDLE_MS;
    contextId = inputData.contextId || inputData.conversationId || '';
    requestedSessionKey = inputData.openclawSessionKey || inputData.handoff?.openclawSessionKey || inputData.sessionKey || 'agent:main:main';
    const sessionKey = requestedSessionKey;
    const resolvedAttachments = await resolvePulsoAttachments(inputData);
    const gatewayAttachments = [];
    const attachmentFailures = [];
    const built = await Promise.allSettled(buildGatewayAttachments(resolvedAttachments));
    built.forEach((result, index) => {
      if (result.status === 'fulfilled') gatewayAttachments.push(result.value);
      else attachmentFailures.push({ id: resolvedAttachments[index].original?.id, name: resolvedAttachments[index].name, reason: String(result.reason?.message || result.reason) });
    });
    for (const att of (inputData.attachments || [])) {
      if (!resolvedAttachments.some(item => item.original === att)) attachmentFailures.push({id: att?.id, name: att?.name || 'anexo', reason: 'unavailable'});
    }
    const attachmentNotice = attachmentFailures.length ? `\n\n[Estado real dos anexos: ${gatewayAttachments.length} disponível(is); ${attachmentFailures.length} falhou/falharam: ${attachmentFailures.map(a => `${a.name} (${a.id || 'sem id'})`).join(', ')}. Informe Fe que estes arquivos não puderam ser lidos e peça reenvio somente deles se necessário. Continue o pedido com o texto e os anexos válidos; não invente o conteúdo ausente nem afirme ter visto o arquivo.]` : '';
    let rawMessage = (inputData.input || '') + attachmentNotice;
    const isSteeringDelivery = inputData.deliveryMode === 'steer';
    // Modo presença é latência-crítico (voz ao vivo); não injeta contexto
    // Notion ali pra não pesar o turno. No chat normal, a área tem sua
    // página Notion tratada como fonte de verdade e prependada à mensagem.
    // Steering já entra em um turno que contém esses blocos; repeti-los torna
    // a intervenção mais lenta e pode alterar desnecessariamente o foco.
    // A client profile never inherits area_trabalho/Fe sources by accident.
    // Registry setup and source links are canonical in both text and voice.
    const profileProductionContract = clientProfileScope.isClient ? '\n[PRODUÇÃO CANÔNICA DO PERFIL]\nCopy ou e-mail solicitado deve ser escrito no VERBO, em documento/pasta do projeto. Consultar /root/projects/worktrees/pulso-client-round-20261207/docs/PULSO-CLIENT-PRODUCTION-v1.md e operar o consumidor oficial node /root/projects/worktrees/pulso-client-round-20261207/scripts/verbo-documents-client.cjs, JSON por stdin. Confirmar titular canônico (owner), profileId e contextId. Fluxo read → saveDocument com expectedStamp/expectedRevision e requestId idempotente → readback de pasta/documento/revisão. Não substituir por arquivo solto ou chat. Devolver objeto exato, pedir aprovação editorial e indicar próximo destino/pendência; não enviar/publicar por inferência.\n[/PRODUÇÃO CANÔNICA DO PERFIL]\n' : '';
    const scopedProfileBlock=inputData.runtimeAuthority?.trustedPilot===true ? clientProfileScope.profileBlock.replace('Piloto operado por Fe na conta titular; não é uma conta de cliente independente nem prova de isolamento multiusuário.','Piloto colaborativo de confiança autorizado expressamente por Fe. Pessoa confirmada no bloco de identidade; negócio permanece Sara. Não é uma certificação de isolamento de todas as ferramentas.') : clientProfileScope.profileBlock;
    const profileContext = (isSteeringDelivery ? '' : scopedProfileBlock + profileProductionContract) + verifiedActorBlock(inputData);
    const areaNotionContext = clientProfileScope.isClient || clientProfileScope.isPersonal || inputData.mode === 'presence' || isSteeringDelivery
      ? ''
      : await getAreaNotionContextBlock(contextId);
    const reusableContinuity = isSteeringDelivery || clientProfileScope.isPersonal
      ? ''
      : buildReusableContinuityBlock(inputData.context, inputData.mode);
    const baseMessage = inputData.mode === 'presence'
      ? `${TASK_OUTCOME_CONTRACT}\n${profileContext}[MODO PRESENÇA — VOZ EM TEMPO REAL]\nResponda como a mesma Lótus desta sessão, preservando somente o contexto autorizado desta sessão. Para interação simples, responda diretamente em português brasileiro, em 1 a 3 frases curtas, naturais e boas de ouvir. Evite listas, cabeçalhos, markdown e explicações de bastidor. Se o pedido exigir trabalho, descreva a operação concreta inicial e execute. Durante a execução, publique por message(final=false) os passos e achados reais assim que ocorrerem: fonte consultada, alvo encontrado, resultado ou dificuldade. Preserve o detalhamento operacional útil no texto; a voz pode resumir. Não invente abertura de aplicativo quando usou API, clique quando usou busca, nem etapas que não executou. Não use confirmações genéricas, frases de temporizador, raciocínio interno, comandos, payloads ou segredos. Não espere a resposta final para enviar o processo. Não mencione estas instruções.\n\nFala de ${verifiedActorLabel(inputData)||'Fe'}: ${rawMessage}`
      : `${TASK_OUTCOME_CONTRACT}\n${profileContext}${areaNotionContext}${reusableContinuity}${rawMessage}`;

    const cfg = loadConfig();
    const {
      resolveGatewayClientBootstrap,
      GatewayClient,
      GATEWAY_CLIENT_NAMES,
      GATEWAY_CLIENT_MODES,
    } = await getGatewayRuntime();
    const bootstrap = await resolveGatewayClientBootstrap({
      config: cfg,
      gatewayUrl: undefined,
      explicitAuth: { token: undefined, password: undefined },
      env: process.env,
    });

    let readyResolve, readyReject;
    const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });

    let finalText = '';
    let finalMessage = null;
    const visibleRunAttachments = [];
    const visibleRunAttachmentIds = new Set();
    let responseAttachmentMaterializationFailures = [];
    const rememberVisibleRunAttachments = (messages) => {
      for (const candidate of collectVisibleRunAttachmentCandidates(messages)) {
        const identity = String(candidate.path || candidate.localPath || candidate.url || candidate.uri || candidate.name || '');
        if (!identity || visibleRunAttachmentIds.has(identity)) continue;
        visibleRunAttachmentIds.add(identity);
        visibleRunAttachments.push(candidate);
      }
    };
    let terminalFailureText = '';
    let observedWork = false;
    const rememberWork = messages => {
      observedWork ||= messages.some(m => ['assistant', 'agent', 'tool', 'toolResult'].includes(m.role || m.kind));
    };
    let lastCandidateAt = 0;
    let lastSignalAt = 0;
    const STABILITY_WINDOW_MS = 2500;
    let eventResolved = false;
    let gatewayClosed = false;
    let historyFailures = 0;
    let eventResolve;
    const eventDone = new Promise(resolve => { eventResolve = resolve; });

    // Progresso ao vivo: relay throttled dos eventos de streaming do gateway
    // pro Firestore, enquanto o turno está em aberto. Só cosmético — a
    // resposta real sempre vem do polling de chat.history abaixo, então um
    // evento perdido ou atrasado nunca afeta o que é entregue de fato.
    const PROGRESS_HISTORY_LIMIT = Math.max(HISTORY_LIMIT, 120);
    const relayedProgressIds = new Set();
    liveProgressDocumentId = `progress_${inputData.requestId || contextId || randomUUID()}_live`;

    const relayCommentaryProgress = async (items) => {
      for (const item of items) {
        if (!messageIsCommentary(item)) continue;
        const resolvedItem = await recoverOversizedHistoryMessage(gateway, sessionKey, item);
        const text = extractTextFromMessage(resolvedItem);
        if (!text || !isHumanSafeProgressText(text)) continue;
        const itemId = String(
          resolvedItem?.id || resolvedItem?.messageId || resolvedItem?.idempotencyKey || resolvedItem?.__openclaw?.mirrorIdentity || text,
        );
        if (relayedProgressIds.has(itemId)) continue;
        relayedProgressIds.add(itemId);
        if (suppressVisibleProgress) continue;
        await writeProgress({
          contextId,
          originRequestId: inputData.requestId || null,
          phase: 'commentary',
          occurredAt: messageTimestampMs(resolvedItem) || Date.now(),
          text,
          // Comentários humanos formam o percurso consultável do trabalho.
          // Cada item ganha identidade própria; apenas estados mecânicos
          // (thinking/writing/heartbeat) continuam usando o documento vivo.
          stableId: persistentProgressDocumentId(inputData.requestId, itemId),
        });
      }
    };

    let questionBridge;
    gateway = new GatewayClient({
      url: bootstrap.url,
      token: bootstrap.auth?.token,
      password: bootstrap.auth?.password,
      preauthHandshakeTimeoutMs: bootstrap.preauthHandshakeTimeoutMs,
      clientName: GATEWAY_CLIENT_NAMES.CLI,
      clientDisplayName: 'Pulso Runtime Adapter',
      clientVersion: 'adapter',
      mode: GATEWAY_CLIENT_MODES.CLI,
      onHelloOk: () => readyResolve(),
      onConnectError: (err) => readyReject(err),
      onClose: (code, reason) => {
        gatewayClosed = true;
        if (!eventResolved) {
          eventResolved = true;
          eventResolve();
        }
        readyReject(new Error(`gateway closed (${code}): ${reason}`));
      },
      onEvent: (evt) => {
        void questionBridge?.event(evt).catch(err => log(`question_projection_failed:${err.message}`));
        const payload = evt?.payload || evt;
        const data = payload?.data || evt?.data;
        const eventSessionKey =
          payload?.sessionKey || payload?.session_key || payload?.key ||
          data?.sessionKey || data?.session_key || data?.key ||
          evt?.sessionKey || evt?.session_key || evt?.key || null;

        // Gateway events are broadcast to every connected adapter. Never consume
        // text or lifecycle signals unless the event proves it belongs to this
        // adapter's session. Events without identity are intentionally ignored;
        // the session-scoped chat.history fallback remains the source of truth.
        if (String(eventSessionKey || '').toLowerCase() !== String(sessionKey || '').toLowerCase()) {
          log(JSON.stringify({
            event: 'ws_event_ignored',
            reason: eventSessionKey ? 'session_mismatch' : 'missing_session_key',
            expectedSessionKey: sessionKey,
            eventSessionKey,
          }));
          return;
        }
        const state = payload?.state || evt?.state || data?.state;
        const delta = payload?.delta || payload?.textDelta || evt?.delta || data?.delta || data?.textDelta;
        const text = payload?.text || payload?.message || evt?.text || data?.text || data?.message;


        const stream = payload?.stream || evt?.stream;
        const phase = data?.phase || payload?.phase || evt?.phase;

        log(JSON.stringify({ event: 'ws_event', stream, phase, state, hasDelta: !!delta, textLen: finalText.length }));
        // Lifecycle/model/thinking remain private telemetry and run state.
        // Only canonical human commentary becomes a progress narrative.
        // O gateway já declarou o turno terminal. Antes esse sinal era apenas
        // exibido como progresso e o adapter seguia esperando até o timeout
        // longo, mesmo quando chat.history já continha a resposta completa.
        // Acordar eventDone aqui inicia a janela curta de reconciliação final.
        if (!eventResolved && isTerminalRunEvent({ stream, phase, state, hasText: hasCompleteAssistantText(finalText) })) {
          eventResolved = true;
          eventResolve();
        }
      }
    });

    gateway.start();
    let readyTimeout;
    try {
      await Promise.race([
        ready,
        new Promise((_, reject) => {
          readyTimeout = setTimeout(
            () => reject(new Error(`gateway_ready_timeout`)),
            GATEWAY_READY_TIMEOUT_MS,
          );
        }),
      ]);
    } finally {
      clearTimeout(readyTimeout);
    }

    const modelSwitch = inputData.requestType === 'session_model_switch' || inputData.operation === 'session_model_switch';
    let modelCatalog = null;
    if(modelSwitch || canonicalModelProfile){
      modelCatalog=await publishModelCatalog(gateway,sessionKey,canonicalModelProfile);
      if(modelSwitch){
        appliedModelSelection=await applySessionModel(gateway,sessionKey,inputData.modelSelection,modelCatalog,canonicalModelProfile);
        syncedModelState=await syncSessionRuntimeState(gateway,sessionKey,contextId,appliedModelSelection,inputData);
        if(!syncedModelState)throw Error('session_model_switch_not_confirmed');
        gateway.stop();
        emit({status:'success',responseText:'',rawResponse:'',sourcesConsulted:[],actions:[],attachments:[],meta:{usedGatewayClient:true,usedMethod:'sessions.patch',deliver:false,operation:'session_model_switch',sessionKey,contextId,modelSelectionApplied:appliedModelSelection,sessionModelState:syncedModelState}});
        return;
      }
      // Ordinary messages never choose credentials from their browser snapshot.
      // First use selects only an explicitly registered profile binding.
      const state=await readSessionModelState(gateway,sessionKey);
      if(!state || state.selectedAuthProfileSource!=='user'){
        const scoped=scopeModelCatalog(modelCatalog,canonicalModelProfile),model=scoped.models[0];
        if(!model)throw Error('profile_model_not_registered');
        appliedModelSelection=await applySessionModel(gateway,sessionKey,{provider:model.provider,modelId:model.id},modelCatalog,canonicalModelProfile);
      }else{
        authorizedSelection(modelCatalog,{provider:state.selectedModelProvider,modelId:state.selectedModelId,authProfileId:state.selectedResolvedAuthProfileId},canonicalModelProfile);
        if(!state.selectedResolvedAuthProfileId)throw Error('profile_model_account_unconfirmed');
      }
    }

    questionBridge = createQuestionBridge({scope:{contextId,sessionKey,requestId:inputData.requestId,areaId:inputData.areaId,chatId:inputData.chatId},store:questionStore(),gateway,log});
    const questionReply = await questionBridge.beforeSend(inputData).catch(err=>{if(inputData.context?.questionReply)throw err;log('question_supersede_failed:'+err.message);return null;});
    if(questionReply?.answer) rawMessage = questionReply.answer;
    if(questionReply?.resolved) {
      try { gateway.stop(); } catch {}
      emit({status:'success',responseText:'',actions:[],attachments:[],meta:{steeredIntoActiveRun:isSteeringDelivery,questionResolved:true,sessionKey,contextId}});
      return;
    }

    // Mensagens enviadas enquanto esta mesma conversa já possui um turno
    // ativo não devem abrir um segundo monitor nem esperar outra resposta
    // terminal. Elas entram no runtime vivo como steering; o adapter original
    // continua sendo o único dono do progresso e da resposta final.
    if (isSteeringDelivery) {
      const steerAttachments = gatewayAttachments;

      const steerText = String(rawMessage || '').trim();
      const steerMessage = steerText ? verifiedActorBlock(inputData) + steerText : '';
      if (!steerMessage && steerAttachments.length === 0) {
        throw new Error('openclaw_steer_rejected:empty_message');
      }
      const steerAck = await gateway.request('chat.send', {
        sessionKey,
        suppressCommandInterpretation:inputData.runtimeAuthority?.source==='public_canonical_scope'||inputData.runtimeAuthority?.trustedPilot===true,
        message: steerMessage || 'Considere também os anexos enviados nesta intervenção.',
        attachments: steerAttachments,
        deliver: false,
        queueMode: 'steer',
        idempotencyKey: inputData.idempotencyKey || inputData.requestId || randomUUID(),
      }, { timeoutMs: CHAT_SEND_TIMEOUT_MS });
      await questionBridge.sent(inputData);
      try { gateway.stop(); } catch {}
      emit({
        status: 'success',
        responseText: '',
        rawResponse: '',
        sourcesConsulted: [],
        actions: [],
        attachments: [],
        responseAttachments: [],
        error: null,
        meta: {
          usedGatewayClient: true,
          usedMethod: 'chat.send',
          queueMode: 'steer',
          steeredIntoActiveRun: true,
          parentRequestId: inputData.parentRequestId || null,
          gatewayRunId: steerAck?.runId || null,
          gatewayStatus: steerAck?.status || null,
          deliver: false,
          sessionKey,
          requestedSessionKey,
          contextId,
          attachmentCount: resolvedAttachments.length,
        },
      });
      return;
    }

    const rememberedExecution = await readExecutionAffinity(sessionKey);
    const executionIntent = applyExecutionAffinity(executionTarget, rememberedExecution, inputData.executionTarget, contextId);
    const executionResolution = await resolveExecutionTargetStatus(gateway, executionIntent);
    executionTarget = executionResolution.target;
    executionTargetStatus = executionResolution.status;
    // Keep affinity in workflow metadata, never in a hard per-session node pin.
    executionBinding = await bindSessionExecutionTarget(
      gateway,
      sessionKey,
      executionTarget,
      executionTargetStatus,
    );
    await writeExecutionAffinity(sessionKey, contextId, executionTarget, executionTargetStatus, executionIntent.preferenceRevision)
      .catch(error => log(`execution_affinity_write_failed ${error.code || error.name}`));
    const executionTargetContext = buildExecutionTargetContext(executionTarget, executionTargetStatus);
    const message = executionTargetContext ? `${executionTargetContext}\n\n${baseMessage}` : baseMessage;

    if(!modelCatalog){
      try{await publishModelCatalog(gateway,sessionKey);}catch(error){log(`model_catalog_refresh_failed ${error.message}`);}
    }

    const sentAt = Date.now();
    let beforeItems = [];
    try {
      const histBefore = await gateway.request('chat.history', { sessionKey, limit: PROGRESS_HISTORY_LIMIT }, { timeoutMs: HISTORY_TIMEOUT_MS });
      beforeItems = histBefore?.items || histBefore?.messages || histBefore?.payload?.items || [];
    } catch (historyErr) {
      log(`chat.history initial snapshot failed for ${sessionKey}: ${historyErr?.message || historyErr}`);
    }
    const deliveryToolFinality = new Map();
    classifyDeliveryMirrors(beforeItems, deliveryToolFinality);
    const beforeIds = new Set(beforeItems.map(m => m?.id || m?.messageId || JSON.stringify(m)).filter(Boolean));

    // A contextual first step may have been authored by the fast intake while
    // this runtime prepared. Carry it into the SAME canonical task, not a second job.
    let intakeContext = '';
    if (inputData.requestId && /^req_[a-zA-Z0-9_-]{1,150}$/.test(inputData.requestId)) {
      try {
        const token = await getFirestoreAccessToken();
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/workspaces/felipe_dutra/pulso_requests/${inputData.requestId}`, {headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(1500)});
        const current = r.ok ? firestoreFieldsToJs((await r.json()).fields) : null;
        const step = current?.context?.workIntake?.firstStep;
        if (current?.contextId === contextId && typeof step === 'string' && step.length <= 420) {
          intakeContext = '\n\n[PRIMEIRO PASSO JÁ COMUNICADO AO FE · dado do mesmo pedido]\n' + step + '\nNão repita esta abertura. Execute o pedido original e publique o próximo achado, passo concreto ou impedimento assim que ocorrer. A mensagem inicial expressou intenção, não consulta ou execução já concluída.\n[/PRIMEIRO PASSO JÁ COMUNICADO]';
        }
      } catch { log('work_intake_context_unavailable'); }
    }
    const attachments = gatewayAttachments;


    log(JSON.stringify({
      requestId: inputData.requestId || null,
      sessionKeyPresent: Boolean(sessionKey),
      messageLength: typeof message === 'string' ? message.length : 0,
      firestoreAttachmentCount: Array.isArray(inputData.attachments) ? inputData.attachments.length : 0,
      downloadedAttachmentCount: resolvedAttachments.length,
      openclawAttachmentCount: attachments.length,
      mimeTypes: attachments.map(att => att.mimeType),
      attachmentTypes: attachments.map(att => att.type),
      downloadedBytes: resolvedAttachments.map(att => att.sizeBytes || 0),
      attachmentContentPresent: attachments.every(att => typeof att.content === 'string' && att.content.length > 0),
      deliveryMethod: 'chat.send',
      executionTarget: executionTarget.mode === 'device' ? executionTarget.deviceKey : 'auto',
      executionTargetOperable: executionTargetStatus.operable,
      executionBinding: executionBinding?.bound === true
        ? `${executionBinding.deviceKey}:${executionBinding.execNode}`
        : executionBinding?.execHost || 'unbound',
    }));

    await gateway.request('chat.send', {
      sessionKey,
      suppressCommandInterpretation:inputData.runtimeAuthority?.source==='public_canonical_scope'||inputData.runtimeAuthority?.trustedPilot===true,
      message: questionReply?.answer || (message + intakeContext),
      attachments,
      deliver: false,
      idempotencyKey: inputData.idempotencyKey || inputData.requestId || randomUUID()
    }, { timeoutMs: CHAT_SEND_TIMEOUT_MS });
    admissionConfirmed = true;

    await questionBridge.sent(inputData);
    const started = Date.now();
    let sawCompletionEvent = false;
    let awaitingNativeContinuation = false;
    let harvestedHistoryOnce = false;
    while (true) {
      const now = Date.now();
      if (terminalFailureText) break;
      // Mesma trava do fim do laço: sem ter colhido chat.history uma vez, um
      // turno rápido saía daqui na primeira volta e o passo a passo sumia.
      if (harvestedHistoryOnce && hasCompleteAssistantText(finalText) && sawCompletionEvent && lastCandidateAt && (now - lastCandidateAt) >= STABILITY_WINDOW_MS) break;
      if (harvestedHistoryOnce && hasCompleteAssistantText(finalText) && lastSignalAt && (now - lastSignalAt) >= responseIdleMs) break;
      if (gatewayClosed) break;
      const elapsed = now - started;
      if (RESPONSE_TIMEOUT_MS > 0 && elapsed >= RESPONSE_TIMEOUT_MS) break;
      const remaining = RESPONSE_TIMEOUT_MS <= 0 ? POLL_INTERVAL_MS : RESPONSE_TIMEOUT_MS - elapsed;
      await Promise.race([
        eventDone.then(() => { sawCompletionEvent = true; }),
        new Promise(r => setTimeout(r, Math.min(POLL_INTERVAL_MS, Math.max(remaining, 0))))
      ]);
      const afterWaitNow = Date.now();
      // Nunca sair sem ter colhido chat.history ao menos uma vez: é ali que
      // moram os comentários de andamento (o passo a passo que o Fe lê no
      // dropdown). Sem esta trava, um turno rápido podia sair do laço antes
      // da primeira colheita e entregar só a resposta final, sem processo.
      const mayLeaveLoop = harvestedHistoryOnce;
      if (mayLeaveLoop && hasCompleteAssistantText(finalText) && sawCompletionEvent && lastCandidateAt && (afterWaitNow - lastCandidateAt) >= STABILITY_WINDOW_MS) break;
      if (mayLeaveLoop && hasCompleteAssistantText(finalText) && lastSignalAt && (afterWaitNow - lastSignalAt) >= responseIdleMs) break;
      if (gatewayClosed) break;
      if (historyFailures >= MAX_HISTORY_FAILURES) break;
      try {
        const hist = await gateway.request('chat.history', { sessionKey, limit: PROGRESS_HISTORY_LIMIT }, { timeoutMs: HISTORY_TIMEOUT_MS });
        const items = classifyDeliveryMirrors(hist?.items || hist?.messages || hist?.payload?.items || [], deliveryToolFinality);
        const newItems = items.filter(m => {
          const id = m?.id || m?.messageId || JSON.stringify(m);
          const createdAt = messageTimestampMs(m);
          return !beforeIds.has(id) && (
            messageBelongsToRequest(m, inputData.requestId)
            || createdAt === 0
            || createdAt >= sentAt - 2000
          );
        });
        awaitingNativeContinuation ||= hasYieldedNativeContinuation(newItems);
        rememberWork(newItems);
        rememberVisibleRunAttachments(newItems);
        await questionBridge.history(newItems);
        await relayCommentaryProgress(newItems);
        harvestedHistoryOnce = true;
        terminalFailureText = findTerminalFailure(newItems);
        for (let i = newItems.length - 1; !terminalFailureText && i >= 0; i--) {
          const m = await recoverOversizedHistoryMessage(gateway, sessionKey, newItems[i]);
          const role = m?.role || m?.authorRole || m?.kind;
          const text = extractTextFromMessage(m);
          if (
            (role === 'assistant' || role === 'agent') &&
            !messageIsCommentary(m) &&
            !messageLooksInternal(m) &&
            (text || collectAssistantAttachmentCandidates(m, text).length > 0) &&
            (!text || isHumanSafeAssistantText(text))
          ) {
            const candidate = clampText(text);
            // chat.history returns the same completed assistant item on every
            // poll. Resetting these timestamps for identical text kept the
            // adapter alive forever, because the idle window could never
            // elapse. Only real content changes are progress signals.
            if (candidate !== finalText) {
              finalText = candidate;
              lastCandidateAt = Date.now();
              lastSignalAt = lastCandidateAt;
            }
            finalMessage = m;
            break;
          }
        }
        historyFailures = 0;
      } catch (historyErr) {
        historyFailures += 1;
        log(`chat.history fallback failed for ${sessionKey}: ${historyErr?.message || historyErr}`);
        if (gatewayClosed || historyFailures >= MAX_HISTORY_FAILURES) break;
      }
      const afterHistoryNow = Date.now();
      if (terminalFailureText) break;
      if (hasCompleteAssistantText(finalText) && sawCompletionEvent && lastCandidateAt && (afterHistoryNow - lastCandidateAt) >= STABILITY_WINDOW_MS) break;
      if (hasCompleteAssistantText(finalText) && lastSignalAt && (afterHistoryNow - lastSignalAt) >= responseIdleMs) break;
      if (shouldEnterTerminalGrace({ sawCompletionEvent, awaitingNativeContinuation })) {
        const graceStarted = Date.now();
        while (!hasCompleteAssistantText(finalText) && !gatewayClosed && (Date.now() - graceStarted) < RESPONSE_FINAL_GRACE_MS) {
          try {
            const hist = await gateway.request('chat.history', { sessionKey, limit: PROGRESS_HISTORY_LIMIT }, { timeoutMs: HISTORY_TIMEOUT_MS });
            const items = classifyDeliveryMirrors(hist?.items || hist?.messages || hist?.payload?.items || [], deliveryToolFinality);
            const newItems = items.filter(m => {
              const id = m?.id || m?.messageId || JSON.stringify(m);
              const createdAt = messageTimestampMs(m);
              return !beforeIds.has(id) && (
                messageBelongsToRequest(m, inputData.requestId)
                || createdAt === 0
                || createdAt >= sentAt - 2000
              );
            });
            awaitingNativeContinuation ||= hasYieldedNativeContinuation(newItems);
            rememberWork(newItems);
        rememberVisibleRunAttachments(newItems);
            await questionBridge.history(newItems);
        await relayCommentaryProgress(newItems);
            terminalFailureText = findTerminalFailure(newItems);
            for (let i = newItems.length - 1; !terminalFailureText && i >= 0; i--) {
              const m = await recoverOversizedHistoryMessage(gateway, sessionKey, newItems[i]);
              const role = m?.role || m?.authorRole || m?.kind;
              const text = extractTextFromMessage(m);
              if (
                (role === 'assistant' || role === 'agent') &&
                !messageIsCommentary(m) &&
                !messageLooksInternal(m) &&
                (text || collectAssistantAttachmentCandidates(m, text).length > 0) &&
                (!text || isHumanSafeAssistantText(text))
              ) {
                const candidate = clampText(text);
                if (candidate !== finalText) {
                  finalText = candidate;
                  lastCandidateAt = Date.now();
                  lastSignalAt = lastCandidateAt;
                }
                finalMessage = m;
                break;
              }
            }
          } catch (historyErr) {
            log(`chat.history grace fallback failed for ${sessionKey}: ${historyErr?.message || historyErr}`);
          }
            if (hasCompleteAssistantText(finalText) || terminalFailureText || gatewayClosed) break;
          await new Promise(r => setTimeout(r, Math.min(POLL_INTERVAL_MS, 1000)));
        }
        break;
      }
    }

    // Reconciliação terminal: o evento de fim pode anteceder por alguns
    // milissegundos a materialização da mensagem final em chat.history.
    // Uma última leitura por request/run evita o caso em que a resposta já
    // aparece no OpenClaw, mas o adapter encerra sem entregá-la à PULSO.
    if (!gatewayClosed) {
      try {
        const hist = await gateway.request('chat.history', { sessionKey, limit: PROGRESS_HISTORY_LIMIT }, { timeoutMs: HISTORY_TIMEOUT_MS });
        const items = classifyDeliveryMirrors(hist?.items || hist?.messages || hist?.payload?.items || [], deliveryToolFinality);
        const terminalItems = items.filter(m => {
          const id = m?.id || m?.messageId || JSON.stringify(m);
          const createdAt = messageTimestampMs(m);
          return !beforeIds.has(id) && (
            messageBelongsToRequest(m, inputData.requestId)
            || createdAt === 0
            || createdAt >= sentAt - 2000
          );
        });
        rememberVisibleRunAttachments(terminalItems);
        await relayCommentaryProgress(terminalItems);
        for (let i = terminalItems.length - 1; i >= 0; i -= 1) {
          const m = await recoverOversizedHistoryMessage(gateway, sessionKey, terminalItems[i]);
          const role = m?.role || m?.authorRole || m?.kind;
          const text = extractTextFromMessage(m);
          if (
            (role === 'assistant' || role === 'agent')
            && !messageIsCommentary(m)
            && !messageLooksInternal(m)
            && (text || collectAssistantAttachmentCandidates(m, text).length > 0)
            && (!text || isHumanSafeAssistantText(text))
          ) {
            if (text) finalText = clampText(text);
            finalMessage = m;
            break;
          }
        }
      } catch (historyErr) {
        log(`chat.history terminal reconciliation failed for ${sessionKey}: ${historyErr?.message || historyErr}`);
      }
    }

    syncedModelState = await syncSessionRuntimeState(
      gateway,
      sessionKey,
      contextId,
      appliedModelSelection,
      inputData,
    ).catch(error => {
      log(`session_model_state_sync_failed phase=terminal error=${String(error?.message || error)}`);
      return syncedModelState;
    });

    const gatewayArtifacts = await materializeGatewayArtifactCandidates(
      gateway,
      sessionKey,
      visibleRunAttachments,
      bootstrap.url,
    );
    visibleRunAttachments.splice(0, visibleRunAttachments.length, ...gatewayArtifacts.resolved);
    responseAttachmentMaterializationFailures = gatewayArtifacts.failures;
    if (responseAttachmentMaterializationFailures.length > 0) {
      log(`assistant_artifact_materialization_failed ${JSON.stringify({
        observed: visibleRunAttachmentIds.size,
        resolved: visibleRunAttachments.length,
        failures: responseAttachmentMaterializationFailures,
      })}`);
    }

    // Busy admission is handled inside this request, never as public worker boilerplate.
    if(isAdmissionBusy(terminalFailureText)&&!observedWork&&!finalText){
      gateway.stop();
      const recovered=await recoverBusyAdmission({input:inputData,failure:terminalFailureText,observedWork,finalText,
        wait:ms=>new Promise(resolve=>setTimeout(resolve,ms)),
        record:async incident=>{try{await patchFirestoreDocument(`workspaces/felipe_dutra/pulso_recovery_incidents/${inputData.requestId}`,incident);}catch(e){log(`admission_incident_write_failed ${e.message}`);}},
        retry:next=>runTaskContinuation(next,Math.max(60000,Number(inputData.taskDeadlineMs||(adapterStartedAt+780000))-Date.now()),{admissionRetry:true})});
      if(recovered){emit(recovered);return;}
    }
    if (inputData.sessionRotationAwareWorker === true && isRecoverableThreadClaim(terminalFailureText, finalText, inputData.claimRecoveryAttempt, observedWork)) {
      try {
        const retryInput = await rotateRejectedThread(gateway, inputData, sessionKey, executionBinding);
        gateway.stop();
        const retry = await runTaskContinuation(retryInput, Math.max(60000, Number(inputData.taskDeadlineMs || (adapterStartedAt + 780000)) - Date.now()));
        retry.meta = {...retry.meta, claimRecoveryAttempt:1, claimRecoveryPredecessor:sessionKey};
        emit(retry);
        return;
      } catch (error) { log(`claim_recovery_failed ${error.message}`); }
    }
    try { gateway.stop(); } catch {}

    const blockedSuspiciousPayload = Boolean(finalText && !isHumanSafeAssistantText(finalText));
    const blockedIncompletePayload = Boolean(finalText && looksTruncatedOrIncomplete(finalText));
    if (blockedSuspiciousPayload || blockedIncompletePayload) {
      log(`[ADAPTER] finalText acumulado falhou na validação de segurança ao fechar, limpando para acionar fallback ou erro.`);
      finalText = '';
    }

    const taskResult = extractTaskOutcome(finalText);
    finalText = taskResult.text;
    let taskOutcome = taskResult.outcome;
    const remainingMs = Math.max(0, Number(inputData.taskDeadlineMs || (adapterStartedAt + 780000)) - Date.now());
    if (finalText && inputData.mode !== 'presence' && !terminalFailureText && shouldContinueTask(taskOutcome, continuationAttempt, remainingMs)) {
      await writeProgress({ contextId, originRequestId: inputData.requestId, phase: 'continuing',
        text: 'Conferindo o fechamento da etapa antes de concluir o acompanhamento.', stableId: liveProgressDocumentId });
      try {
        const continuation = await runTaskContinuation(continuationInput({ ...inputData,
          taskDeadlineMs: Date.now() + remainingMs }, taskOutcome), remainingMs);
        if (continuation.status !== 'success') throw new Error('continuation_failed');
        continuation.meta = { ...continuation.meta, taskContinuationAttempt: 1 };
        emit(continuation);
        return;
      } catch (error) {
        log(`task_continuation_failed ${error.code || error.message}`);
        taskOutcome = { ...taskOutcome, state: 'blocked', nextAction: 'Reconciliar a execução canônica antes de retomar; não repetir efeitos.' };
        finalText += '\n\nA continuação automática não terminou. A tarefa permanece pendente; não há execução ativa confirmada.';
      }
    } else if (taskOutcome.state === 'continue') {
      finalText += '\n\nA tarefa permanece pendente. Esta tentativa atingiu o limite de continuação; não há execução ativa confirmada.';
    }

    const nativeMedia = extractNativeMediaDirectives(finalText);
    finalText = nativeMedia.text;
    const { cleanedText: finalTextClean, actions: localActions } = extractLocalActions(finalText);
    if (localActions.length) {
      log(`[ADAPTER] ${localActions.length} LOCAL_ACTION extraída(s) da resposta.`);
    }
    finalText = finalTextClean;

    const responseAttachmentMessage = visibleRunAttachments.length > 0
      ? {
          ...(finalMessage || {}),
          attachments: [
            ...(Array.isArray(finalMessage?.attachments) ? finalMessage.attachments : []),
            ...visibleRunAttachments,
            ...nativeMedia.attachments,
          ],
        }
      : (nativeMedia.attachments.length > 0
          ? {
              ...(finalMessage || {}),
              attachments: [
                ...(Array.isArray(finalMessage?.attachments) ? finalMessage.attachments : []),
                ...nativeMedia.attachments,
              ],
            }
          : finalMessage);
    const persistedAttachments = await persistAssistantAttachments(responseAttachmentMessage, finalText, {
      contextId,
      requestId: inputData.requestId || randomUUID(),
    });
    const responseAttachments = persistedAttachments.attachments;
    const responseAttachmentPersistenceFailures = persistedAttachments.failures;
    const deliveryFailures = [...responseAttachmentMaterializationFailures, ...responseAttachmentPersistenceFailures];
    const deliveryResult = reconcileAssistantDelivery(finalText, responseAttachments, deliveryFailures, terminalFailureText);
    finalText = deliveryResult.text;
    const hasResponse = deliveryResult.hasResponse;
    if (!hasResponse || (deliveryFailures.length && taskOutcome.state === 'completed')) {
      taskOutcome = { ...taskOutcome, state: 'blocked', summary: 'Entrega não concluída.',
        nextAction: 'Recuperar a resposta e os anexos válidos do pedido original, sem repetir efeitos.' };
    }

    if (!suppressVisibleProgress) {
      await writeProgress({
        contextId,
        originRequestId: inputData.requestId || null,
        ...taskProgress(taskOutcome, hasResponse),
        taskOutcome,
        stableId: liveProgressDocumentId,
      });
    }
    emit({
      status: hasResponse ? 'success' : 'error',
      responseDeliveredAt: new Date().toISOString(),
      responseText: finalText || (terminalFailureText
        ? 'Esta tentativa falhou antes de produzir uma resposta. O pedido continua pendente; a disponibilidade do executor ainda precisa ser verificada.'
        : (responseAttachments.length > 0
          ? ''
          : 'Estou em cima disso, mas a resposta não fechou direito aqui. Me chama de novo nesta mesma conversa que eu sigo.')),
      rawResponse: finalText || '',
      sourcesConsulted: [],
      actions: localActions,
      attachments: responseAttachments,
      responseAttachments,
      error: hasResponse ? null : (terminalFailureText
        ? 'OPENCLAW_RUN_FAILED_BEFORE_REPLY'
        : (RESPONSE_TIMEOUT_MS > 0 ? 'OPENCLAW_RESPONSE_TIMEOUT' : 'OPENCLAW_CHAT_RESPONSE_CORRELATION_FAILED')),
      meta: {
        usedGatewayClient: true,
        usedMethod: 'chat.send',
        deliver: false,
        sessionKey,
        requestedSessionKey,
        contextId,
        attachmentCount: resolvedAttachments.length,
        attachmentFailures,
        taskOutcome,
        taskContinuationAttempt: continuationAttempt,
        deliveredAttachmentCount: gatewayAttachments.length,
        localAttachmentCount: resolvedAttachments.filter(a => a.localPath).length,
        responseAttachmentCount: responseAttachments.length,
        responseAttachmentObservedCount: visibleRunAttachmentIds.size,
        responseAttachmentMaterializationFailures,
        responseAttachmentPersistenceFailures,
        responseAttachmentExpectedCount: persistedAttachments.expected + responseAttachmentMaterializationFailures.length,
        correlation: hasResponse ? 'gateway_events_history_terminal_reconciliation' : 'timeout_after_events_and_history',
        blockedSuspiciousPayload,
        blockedIncompletePayload,
        responseTimeoutMs: RESPONSE_TIMEOUT_MS,
        responseFinalGraceMs: RESPONSE_FINAL_GRACE_MS,
        responseIdleMs,
        chatSendTimeoutMs: CHAT_SEND_TIMEOUT_MS,
        pollIntervalMs: POLL_INTERVAL_MS,
        historyLimit: HISTORY_LIMIT,
        progressHistoryLimit: PROGRESS_HISTORY_LIMIT,
        historyTimeoutMs: HISTORY_TIMEOUT_MS,
        historyFailures,
        observedWork,
        terminalFailureDetected: Boolean(terminalFailureText),
        terminalFailure: terminalFailureText || null,
        gatewayClosed,
        timedOutWithoutAssistantText: !finalText,
        maxTextChars: MAX_TEXT_CHARS,
        executionTarget,
        executionTargetStatus,
        executionBinding,
        modelSelectionApplied: appliedModelSelection ? {
          provider: appliedModelSelection.provider,
          modelId: appliedModelSelection.modelId,
          modelName: appliedModelSelection.modelName,
          thinkingLevel: appliedModelSelection.thinkingLevel,
        } : null,
        sessionModelState: syncedModelState,
      }
    });
  } catch (err) {
    try { gateway?.stop(); } catch {}
    if(err?.runtimeAuthorityBlocked){
      emit({status:'error',responseText:err.humanMessage,rawResponse:'',actions:[],attachments:[],error:err.message,meta:{contextId:inputData.contextId||inputData.conversationId,sessionKey:inputData.openclawSessionKey||inputData.sessionKey,admissionBlocked:true,usedGatewayClient:false,taskOutcome:{state:'blocked',summary:err.humanMessage}}});
      return;
    }
    if(!admissionConfirmed&&isAdmissionBusy(err?.message)){
      const recovered=await recoverBusyAdmission({input:inputData,failure:err.message,observedWork:false,finalText:'',
        wait:ms=>new Promise(resolve=>setTimeout(resolve,ms)),
        record:incident=>patchFirestoreDocument(`workspaces/felipe_dutra/pulso_recovery_incidents/${inputData.requestId}`,incident).catch(e=>log(`admission_incident_write_failed ${e.message}`)),
        retry:next=>runTaskContinuation(next,Math.max(60000,Number(inputData.taskDeadlineMs||(adapterStartedAt+780000))-Date.now()),{admissionRetry:true})});
      if(recovered){emit(recovered);return;}
    }
    if (!suppressVisibleProgress) {
      await writeProgress({
        contextId,
        originRequestId: inputData.requestId || null,
        phase: 'interrupted',
        text: 'A execução foi interrompida antes de produzir uma resposta final.',
        stableId: liveProgressDocumentId,
      });
    }
    const stack = err && err.stack ? err.stack : String(err);
    log(stack);
    emit({
      status: 'error',
      responseText: '',
      rawResponse: '',
      sourcesConsulted: [],
      error: String(err.message || err),
      stack,
      meta: {
        usedGatewayClient: true,
        usedMethod: 'chat.send',
        deliver: false,
        requestedSessionKey,
        contextId,
        responseTimeoutMs: RESPONSE_TIMEOUT_MS,
        responseFinalGraceMs: RESPONSE_FINAL_GRACE_MS,
        responseIdleMs,
        chatSendTimeoutMs: CHAT_SEND_TIMEOUT_MS,
        pollIntervalMs: POLL_INTERVAL_MS,
        historyLimit: HISTORY_LIMIT,
        historyTimeoutMs: HISTORY_TIMEOUT_MS,
        executionTarget,
        executionTargetStatus,
        executionBinding,
      }
    });
  }
}

export {
  main,
  getAreaNotionContextBlock,
  isVisibleProgressPayload,
  normalizePresenceMode,
  isRecoverableThreadClaim,
  terminalFailureFromMessage,
  buildGatewayAttachments,
  resolvePulsoAttachments,
  bindSessionExecutionTarget,
  buildReusableContinuityBlock,
  classifyDeliveryMirrors,
  createOrderedProgressWriter,
  messageIsCommentary,
  collectAssistantAttachmentCandidates,
  extractNativeMediaDirectives,
  collectVisibleRunAttachmentCandidates,
  materializeGatewayArtifactCandidates,
  hasYieldedNativeContinuation,
  messageConfirmsYieldedNativeContinuation,
  persistAssistantAttachments,
  attachmentDeliveryWarning,
  reconcileAssistantDelivery,
  isHumanSafeProgressText,
  looksLikeInternalProgressText,
  messageBelongsToRequest,
  messageLooksInternal,
  messageTimestampMs,
  persistentProgressDocumentId,
  recoverOversizedHistoryMessage,
  shouldSuppressVisibleProgress,
  splitProgressText,
  shouldEnterTerminalGrace,
  withLocalGatewayClient,
};

if (process.env.PULSO_ADAPTER_UNIT_TEST !== '1') {
  main();
}

export { questionStore };
