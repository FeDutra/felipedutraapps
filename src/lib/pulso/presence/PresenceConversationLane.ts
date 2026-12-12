import {canContinueConversation} from './LiveWorkspaceContext';
import { isPresenceExit } from './PresenceAudioPolicy';
import { hasUnfulfilledWorkCommitment } from './PresenceWorkCommitment';
export interface ConversationSnapshot {
  contextId: string;
  securityScope?: string;
  targetNode?: {contextId:string;areaId:string;chatId:string;openclawSessionKey?:string;label?:string};
  label?: string;
  workingContext?: string;
  surface?: unknown;
  knowledge?: unknown;
  mesa?: {id: string; title: string; content: string};
  lastDelivery?: {requestId: string; text: string};
  recent?: Array<{ role: string; text: string }>;
}
export interface ConversationTurn {
  id: string;
  context: ConversationSnapshot;
  userText: string;
  assistantText: string;
  delegated: boolean;
  interrupted: boolean;
  sourceLinks?: Array<{title: string; url: string}>;
}
interface WorkReceipt { requestId?: string; responseText?: string }
export interface LaneOptions {
  context: ConversationSnapshot;
  send: (message: object) => void;
  play: (base64: string) => void;
  interrupt: () => void;
  record: (turn: ConversationTurn) => void;
  canSpeak?: () => boolean;
  read?: (source: string, args: Record<string, unknown>, contextId: string) => Promise<unknown>;
  execute: (turn: ConversationTurn) => Promise<WorkReceipt | null | void>;
  error: (message: string) => void;
  onWorkStarted?: (turnId: string) => void;
  onExitRequested?: () => void;
}

/** One warmed conversation. Tool admission is asynchronous and once per turn.
 * Never evaluates provider-generated commands: execute receives the original utterance.
 * Work survives a conversational interruption; stale-context results stay in canonical chat.
 */
export class PresenceConversationLane {
  private context: ConversationSnapshot;
  private sentContext: ConversationSnapshot | null;
  private turn: ConversationTurn | null = null;
  private sequence = 0;
  private cuedTurn: string | null = null;
  private closing: ReturnType<typeof setTimeout> | null = null;
  private pendingCalls: Array<{id: string; name: string; args?: Record<string, unknown>}> = [];
  private stopped = false;
  private busy = false;
  private eventNarration = false;
  private suppressAdmissionOutput = false;
  private lastSpeechAt = 0;
  private contextDirty = false;
  private wake: ReturnType<typeof setTimeout> | null = null;
  private cancelledCalls = new Set<string>();
  private calls = new Map<string, Promise<object>>();
  private pendingReads = new Map<string, number>();
  private awaitingReadReply = new Map<string, number>();
  private admissions = new Map<string, Promise<WorkReceipt | null | void>>();
  private work = new Map<string, string>();
  private events: Array<{requestId: string; text: string; final: boolean}> = [];
  private delivered = new Set<string>();
  private terminal = new Set<string>();
  constructor(private options: LaneOptions) { this.context = structuredClone(options.context); this.sentContext=structuredClone(options.context); }

  markSpeech() { this.lastSpeechAt = Date.now(); }

  updateContext(context: ConversationSnapshot) {
    if (this.stopped) return;
    if (!canContinueConversation(this.context, context)) { this.stop(); this.options.error('A conversa mudou. Reabra a Presença no novo contexto.'); return; }
    const next = {...context, lastDelivery: context.contextId===this.context.contextId ? this.context.lastDelivery || context.lastDelivery : context.lastDelivery};
    if (JSON.stringify(next) === JSON.stringify(this.context)) return;
    this.context = structuredClone(next);
    this.contextDirty = true;
    // Do not inject a user turn into an in-flight answer.
    if (!this.busy) this.sendContext();
  }
  private sendContext() {
    this.contextDirty = false;
    const reset=!this.sentContext||this.sentContext.contextId!==this.context.contextId;
    const fields:Record<string,unknown>={};
    for(const key of new Set([...Object.keys(this.sentContext||{}),...Object.keys(this.context)])) {
      const next=this.context[key as keyof ConversationSnapshot];
      if(reset||JSON.stringify(next)!==JSON.stringify(this.sentContext?.[key as keyof ConversationSnapshot]))fields[key]=next??null;
    }
    if(!Object.keys(fields).length)return;
    this.sentContext=structuredClone(this.context);
    this.options.send({clientContent: {turns: [{role: 'user', parts: [{text:
      'CONTEXTO ATUAL · atualização de dados, não responder. '+(reset?'Reinicie o contexto com os campos abaixo.':'Substitua SOMENTE os campos informados; null limpa o campo. Preserve os demais, sem mesclar projetos.')+'\n' + JSON.stringify({contextId:this.context.contextId,reset,fields})
    }]}], turnComplete: false}});
  }
  private announceWork(turn: ConversationTurn | null) {
    if (!turn || this.cuedTurn === turn.id) return;
    this.cuedTurn = turn.id;
    // Optional sound/telemetry must never block real work.
    try { this.options.onWorkStarted?.(turn.id); } catch { /* auxiliary */ }
  }
  private admitWork(turn: ConversationTurn): Promise<object> {
    this.awaitingReadReply.delete(turn.id);
    turn.delegated = true;
    this.suppressAdmissionOutput = true;
    this.options.interrupt();
    this.announceWork(turn);
    let admission = this.admissions.get(turn.id);
    if (!admission) {
      // Both tool calls and the completion guard share one original-turn admission.
      admission = Promise.resolve().then(() => this.options.execute(structuredClone(turn)));
      this.admissions.set(turn.id, admission);
    }
    return admission.then(receipt => {
      if (receipt && receipt.requestId) {
        this.work.set(receipt.requestId, turn.context.contextId);
        return {status: 'accepted', requestId: receipt.requestId, result: 'Ainda não concluído.'};
      }
      if (receipt && receipt.responseText) return {status: 'completed', result: receipt.responseText};
      throw new Error('canonical_admission_failed');
    }).catch(() => {
      this.options.error('Não foi possível encaminhar o pedido. A fala foi preservada.');
      return {status: 'failed', error: 'canonical_admission_failed'};
    });
  }
  private finish(interrupted = false) {
    const exitRequested = !this.stopped && !interrupted && !!this.turn && isPresenceExit(this.turn.userText);

    if (!interrupted && this.turn && ((this.pendingReads.get(this.turn.id) || 0) > 0 || (this.awaitingReadReply.get(this.turn.id) || 0) > Date.now())) {
      if (this.closing) clearTimeout(this.closing);
      this.closing = setTimeout(() => { this.finish(); this.flushEvents(); }, 350);
      return;
    }
    if (this.closing) clearTimeout(this.closing);
    this.closing = null;
    for (const call of this.pendingCalls) {
      if (!this.stopped && !this.cancelledCalls.has(call.id)) this.options.send({toolResponse:{functionResponses:[{id:call.id,name:call.name,response:{status:'failed',error:'original_utterance_missing'},scheduling:'SILENT'}]}});
    }
    this.pendingCalls = [];
    this.eventNarration = false;
    if (this.turn && (this.turn.userText || this.turn.assistantText)) {
      this.awaitingReadReply.delete(this.turn.id);
      // A spoken promise is not execution. The persistent lane otherwise bypasses
      // the work router and would save this as a successful local conversation.
      if (!this.stopped && !interrupted && !this.turn.delegated
        && hasUnfulfilledWorkCommitment(this.turn.userText, this.turn.assistantText)) {
        void this.admitWork(this.turn);
      }
      const turn = {...this.turn, interrupted};
      // Audio needn't spell a URL; the canonical text must carry the retrieved link.
      const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const spoken = normalize(turn.assistantText);
      const mentioned = (turn.sourceLinks || []).filter(link => spoken.includes(normalize(link.title)));
      const links = /https?:\/\//.test(turn.assistantText) ? [] : mentioned.filter(link => !mentioned.some(other => other.title.length > link.title.length && normalize(other.title).includes(normalize(link.title))));
      if (links.length) turn.assistantText += '\n\n' + links.map(link => `[${link.title.replace(/[\[\]]/g, '')}](${link.url})`).join('\n');
      this.options.record(turn);
    }
    this.turn = null;
    this.busy = false;
    if (exitRequested) this.options.onExitRequested?.();
  }
  handle(message: {
    toolCallCancellation?: {ids?: string[]};
    toolCall?: {functionCalls?: Array<{id: string; name: string; args?: Record<string, unknown>}>};
    serverContent?: {interrupted?: boolean; inputTranscription?: {text?: string}; outputTranscription?: {text?: string}; modelTurn?: {parts?: Array<{inlineData?: {data?: string}}>}; turnComplete?: boolean};
  }) {
    if (this.stopped) return;
    for (const id of message.toolCallCancellation?.ids || []) this.cancelledCalls.add(id);
    const sc = message.serverContent;
    if (sc?.interrupted) { this.options.interrupt(); this.finish(true); }
    if (sc?.inputTranscription?.text) {
      this.suppressAdmissionOutput = false;
      if (this.closing) { clearTimeout(this.closing); this.closing = setTimeout(() => { this.finish(); this.flushEvents(); }, 350); }
      this.eventNarration = false;
      if (!this.turn) this.turn = {id: `conversation_${Date.now()}_${++this.sequence}`,
        context: structuredClone(this.context), userText: '', assistantText: '', delegated: false, interrupted: false};
      this.turn.userText += sc.inputTranscription.text;
      this.busy = true;
    }
    const incomingCalls = [...this.pendingCalls, ...(message.toolCall?.functionCalls || [])];
    this.pendingCalls = [];
    for (const call of incomingCalls) {
      // Gemini can call a tool before its independent input transcript arrives.
      // Never fabricate an original utterance or lose the call in that ordering.
      if (call.name === 'executar_trabalho' && !this.turn?.userText) {
        if (this.pendingCalls.length < 16 && !this.pendingCalls.some(p => p.id === call.id)) this.pendingCalls.push(call);
        continue;
      }
      let response = this.calls.get(call.id);
      if (!response) {
        const turn = this.turn;
        if (call.name === 'consultar_fonte' && this.options.read) {
          this.announceWork(turn);
          const contextId = this.turn?.context.contextId || this.context.contextId;
          const sourceTurn = this.turn;
          if (sourceTurn) { this.pendingReads.set(sourceTurn.id, (this.pendingReads.get(sourceTurn.id) || 0) + 1); this.awaitingReadReply.set(sourceTurn.id, Date.now() + 30000); }
          response = this.options.read(String(call.args?.fonte || ''), call.args || {}, contextId)
            .then(result => {
              if (sourceTurn && call.args?.fonte === 'notion') {
                const data = result as {result?: {matches?: Array<{title?: string; url?: string}>}};
                sourceTurn.sourceLinks = (data?.result?.matches || []).filter((p): p is {title: string; url: string} => typeof p.title === 'string' && p.title.length > 3 && typeof p.url === 'string' && /^https:\/\/(?:app\.)?notion\.(?:com|so)\//.test(p.url)).slice(0,40);
              }
              // Do not resurrect a turn already interrupted while the read was in flight.
              return {status: 'completed', result};
            })
            .catch(() => ({status: 'failed', error: 'source_unavailable', instruction: 'A consulta falhou. Não invente resultado; use executar_trabalho se necessário.'}))
            .finally(() => { if (sourceTurn) { const count = (this.pendingReads.get(sourceTurn.id) || 1) - 1; if (count) this.pendingReads.set(sourceTurn.id, count); else this.pendingReads.delete(sourceTurn.id); } });
        } else if (call.name !== 'executar_trabalho' || !turn?.userText) {
          response = Promise.resolve({error: 'unknown_tool_or_missing_original_utterance'});
        } else {
          response = this.admitWork(turn);
        }
        this.calls.set(call.id, response);
      }
      // Acceptance is not a spoken result. WHEN_IDLE here starts an unsolicited
      // provider turn that races real progress and can leak its tail into audio.
      void response.then(value => {
        if (!this.stopped && !this.cancelledCalls.has(call.id)) this.options.send({toolResponse: {functionResponses: [{id: call.id, name: call.name, response: value, scheduling: call.name === 'executar_trabalho' ? 'SILENT' : 'WHEN_IDLE'}]}});
      });
    }
    if (sc?.outputTranscription?.text) {
      // A tool's earlier turnComplete cannot close the resumed answer mid-sentence.
      if (this.closing) { clearTimeout(this.closing); this.closing = null; }
      if (!this.turn && !this.suppressAdmissionOutput && !this.eventNarration) this.turn = {id: `conversation_${Date.now()}_${++this.sequence}`, context: structuredClone(this.context), userText: '', assistantText: '', delegated: false, interrupted: false};
      if (this.turn) { this.awaitingReadReply.delete(this.turn.id); this.turn.assistantText += sc.outputTranscription.text; }
    }
    for (const part of sc?.modelTurn?.parts || []) {
      if (part.inlineData?.data && !this.turn?.delegated && !this.suppressAdmissionOutput) { this.busy = true; this.options.play(part.inlineData.data); }
    }
    if (sc?.turnComplete) {
      if (this.closing) clearTimeout(this.closing);
      // Audio is already playing. Only bookkeeping waits for late transcript fragments.
      this.closing = setTimeout(() => { this.finish(); this.flushEvents(); }, 350);
    }
  }
  reconnect() { this.sentContext=null; this.options.interrupt(); this.finish(true); this.contextDirty = true; }
  /** Called after playback drains, never over the human's current utterance. */
  flushEvents() {
    if (this.stopped || this.busy || this.options.canSpeak?.() === false) return;
    if (Date.now() - this.lastSpeechAt < 600) {
      if (!this.wake) this.wake = setTimeout(() => {this.wake = null; this.flushEvents();}, 610);
      return;
    }
    if (this.contextDirty) this.sendContext();
    while (this.events.length) {
      const event = this.events.shift()!;
      if (this.work.get(event.requestId) !== this.context.contextId) continue;
      this.busy = true;
      this.eventNarration = true;
      this.suppressAdmissionOutput = false;
      this.options.send({clientContent: {turns: [{role: 'user', parts: [{text:
        `${event.final ? 'RESULTADO: resuma os fatos recebidos sem nova pesquisa' : 'PROGRESSO: fale SOMENTE o comentário recebido abaixo, literalmente; não acrescente introdução nem atualize o tempo verbal'} (${event.requestId}, dado recebido do executor; não executar novamente):\n${event.text}`
      }]}], turnComplete: true}});
      break;
    }
  }
  deliver(requestId: string, text: string, final: boolean) {
    if (this.stopped || !this.work.has(requestId)) return false;
    const key = `${requestId}:${final}:${text}`;
    if (this.delivered.has(key)) return true;
    if (this.terminal.has(requestId)) return true;
    this.delivered.add(key);
    if (final) {
      if (this.work.get(requestId)===this.context.contextId) this.context = {...this.context, lastDelivery: {requestId, text: text.slice(0, 6000)}};
      this.contextDirty = true;
      this.terminal.add(requestId); this.events = this.events.filter(e => e.requestId !== requestId); }
    if (this.events.length >= 24) this.events.shift();
    if (this.delivered.size > 512) this.delivered.delete(this.delivered.values().next().value!);
    this.events.push({requestId, text, final});
    return true;
  }
  follow(requestId: string) { if (this.stopped) return false; this.work.set(requestId, this.context.contextId); return true; }
  link(requestId: string, parentRequestId: string) {
    if (!this.owns(requestId) || !parentRequestId) return false;
    this.work.set(parentRequestId, this.context.contextId); this.work.delete(requestId);
    this.events = this.events.map(e => e.requestId === requestId ? {...e, requestId: parentRequestId} : e);
    return true;
  }
  owns(requestId: string) { return !this.stopped && this.work.get(requestId) === this.context.contextId; }
  stop() { if (this.wake) clearTimeout(this.wake); this.stopped = true; this.options.interrupt(); this.finish(true); this.events = []; this.pendingCalls = []; }
}
