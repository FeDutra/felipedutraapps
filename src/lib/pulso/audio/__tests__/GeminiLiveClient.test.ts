import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error Node's strip-types runner executes the TypeScript source directly.
import { GeminiLiveClient, type GeminiLiveConfig } from '../GeminiLiveClient.ts';

const originalWebSocket = globalThis.WebSocket;

type HarnessCallbacks = Pick<GeminiLiveConfig, 'onUserTurnReady' | 'onTranscript'>;

function createHarness(callbacks: Partial<HarnessCallbacks> = {}) {
  const sent: string[] = [];
  const states: string[] = [];
  const client = new GeminiLiveClient({
    relayUrl: 'ws://canary.invalid',
    getAccessToken: async () => 'firebase-canary',
    systemInstruction: 'Canária',
    onStateChange: (state) => states.push(state),
    onError: () => undefined,
    ...callbacks,
  });
  const fakeSocket = {
    readyState: 1,
    close: () => undefined,
    send: (message: string) => sent.push(message),
  };
  Object.assign(client, {
    ws: fakeSocket,
    activeTurnId: 'turn-current',
    awaitingResult: true,
  });
  return { client, sent, states };
}

const handleMessage = (client: GeminiLiveClient, payload: object) => (
  client as unknown as { handleMessage: (raw: string) => Promise<void> }
).handleMessage(JSON.stringify(payload));

test.before(() => {
  globalThis.WebSocket = Object.assign(function WebSocketCanary() {}, { OPEN: 1 }) as unknown as typeof WebSocket;
});

test.after(() => {
  globalThis.WebSocket = originalWebSocket;
});

test('resultado espera a confirmação terminar e só então entra na fila de voz', async () => {
  const { client, sent } = createHarness();
  Object.assign(client, {
    narrationInFlight: {
      kind: 'acknowledgement',
      text: 'Estou verificando.',
      turnId: 'turn-current',
    },
  });

  assert.equal(client.sendResultText('Resultado pronto.', 'turn-current'), true);
  assert.equal(sent.length, 0);

  await (client as unknown as { handleMessage: (raw: string) => Promise<void> }).handleMessage(
    JSON.stringify({ serverContent: { turnComplete: true } })
  );

  assert.equal(sent.length, 1);
  assert.match(sent[0], /\[RESULTADO\] Resultado pronto\./);
});

test('resultado de turno antigo é descartado sem falar', () => {
  const { client, sent } = createHarness();
  assert.equal(client.sendResultText('Não deve falar.', 'turn-old'), false);
  assert.equal(sent.length, 0);
});

test('interrupção limpa áudio e fila do turno sem reaproveitar fala antiga', async () => {
  const { client, sent, states } = createHarness();
  Object.assign(client, {
    narrationInFlight: {
      kind: 'result',
      text: 'Resposta anterior.',
      turnId: 'turn-current',
    },
    narrationQueue: [{
      kind: 'checkpoint',
      text: 'Continuação antiga.',
      turnId: 'turn-current',
    }],
  });

  await (client as unknown as { handleMessage: (raw: string) => Promise<void> }).handleMessage(
    JSON.stringify({ serverContent: { interrupted: true } })
  );

  const snapshot = client as unknown as {
    narrationInFlight: unknown;
    narrationQueue: unknown[];
    awaitingResult: boolean;
  };
  assert.equal(snapshot.narrationInFlight, null);
  assert.equal(snapshot.narrationQueue.length, 0);
  assert.equal(snapshot.awaitingResult, false);
  assert.equal(sent.length, 0);
  assert.equal(states.at(-1), 'listening');
});

test('setup reduz a espera de silêncio sem usar VAD agressivo', () => {
  const { client, sent } = createHarness();
  (client as unknown as { sendSetup: () => void }).sendSetup();

  const setup = JSON.parse(sent[0]).setup;
  assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled, false);
  assert.equal(setup.realtimeInputConfig.automaticActivityDetection.prefixPaddingMs, 40);
  assert.equal(setup.realtimeInputConfig.automaticActivityDetection.silenceDurationMs, 600);
});

test('pedido operacional suprime fala autônoma e entra uma vez no fluxo canônico', async () => {
  const turns: Array<{ turnId: string; userText: string; socialOnly: boolean }> = [];
  const { client, sent } = createHarness({
    onUserTurnReady: (turn) => turns.push(turn),
  });
  const played: string[] = [];
  Object.assign(client, {
    enqueuePlayback: (chunk: string) => played.push(chunk),
    activeTurnId: null,
    awaitingResult: false,
  });

  await handleMessage(client, {
    serverContent: {
      inputTranscription: { text: 'Quais são meus compromissos de hoje?' },
      modelTurn: { parts: [{ inlineData: { data: 'AAE=' } }] },
      turnComplete: true,
    },
  });
  await new Promise(resolve => setTimeout(resolve, 140));

  assert.equal(played.length, 0);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].userText, 'Quais são meus compromissos de hoje?');
  assert.equal(turns[0].socialOnly, false);
  assert.equal(sent.length, 0, 'não deve pedir uma segunda confirmação ao Gemini');
});

test('saudação também entra no fluxo canônico e não duplica a resposta falada', async () => {
  const turns: Array<{ turnId: string; userText: string; socialOnly: boolean }> = [];
  const { client } = createHarness({
    onUserTurnReady: (turn) => turns.push(turn),
  });
  const played: string[] = [];
  Object.assign(client, {
    enqueuePlayback: (chunk: string) => played.push(chunk),
    activeTurnId: null,
    awaitingResult: false,
  });

  await handleMessage(client, {
    serverContent: {
      inputTranscription: { text: 'Oi, bom dia. Tudo bem? E você?' },
      modelTurn: { parts: [{ inlineData: { data: 'AAE=' } }] },
      turnComplete: true,
    },
  });
  await new Promise(resolve => setTimeout(resolve, 140));

  assert.equal(played.length, 1);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].socialOnly, true);
  assert.equal(client.completeResultSilently(turns[0].turnId), true);
  assert.equal(client.completeResultSilently(turns[0].turnId), false);
});

test('transcrição tardia ainda fecha o turno e entra no fluxo canônico', async () => {
  const turns: Array<{ turnId: string; userText: string; socialOnly: boolean }> = [];
  const { client } = createHarness({
    onUserTurnReady: (turn) => turns.push(turn),
  });
  Object.assign(client, {
    activeTurnId: null,
    awaitingResult: false,
  });

  await handleMessage(client, { serverContent: { turnComplete: true } });
  await new Promise(resolve => setTimeout(resolve, 140));
  await handleMessage(client, {
    serverContent: { inputTranscription: { text: 'Verifique minha agenda.' } },
  });
  await new Promise(resolve => setTimeout(resolve, 900));

  assert.equal(turns.length, 1);
  assert.equal(turns[0].userText, 'Verifique minha agenda.');
  assert.equal(turns[0].socialOnly, false);
});

test('recusa de autenticação encerra com código aceito pelo navegador e sem reconexão', async () => {
  const { client, states } = createHarness();
  const closed: number[] = [];
  const errors: string[] = [];
  Object.assign(client, {
    ws: { close: (code: number) => {
      if (code !== 1000 && (code < 3000 || code > 4999)) throw new DOMException('Invalid close code', 'InvalidAccessError');
      closed.push(code);
    } },
    config: { onStateChange: (s: string) => states.push(s), onError: (s: string) => errors.push(s) },
  });
  await handleMessage(client, { authError: true });
  const internal = client as unknown as { closedByUser: boolean; reconnectTimer: unknown; scheduleReconnect: (reason: string) => void };
  internal.scheduleReconnect('Unauthorized');
  assert.deepEqual(closed, [1000]);
  assert.equal(internal.closedByUser, true);
  assert.equal(internal.reconnectTimer, null);
  assert.equal(states.at(-1), 'error');
  assert.match(errors[0], /Entre na sua conta PULSO/);
});

test('falha ao abrir microfone também fecha legalmente e não é confundida com autenticação', async () => {
  const { client, states } = createHarness();
  const closed: number[] = [], errors: string[] = [];
  Object.assign(client, {
    ws: { close: (code: number) => { assert.equal(code, 1000); closed.push(code); } },
    startMic: async () => { throw new Error('denied'); },
    config: { onStateChange: (s: string) => states.push(s), onError: (s: string) => errors.push(s) },
  });
  await handleMessage(client, { setupComplete: true });
  assert.equal(closed.length, 1);
  assert.equal(states.at(-1), 'error');
  assert.match(errors[0], /microfone/);
});

test('cancelar enquanto token carrega impede envio tardio e reconexão', async () => {
  const previous = globalThis.WebSocket;
  let socket: { onopen: () => Promise<void>; onclose: (event: {code:number;reason:string}) => void; close: (code: number) => void };
  const sent: string[] = [];
  let resolveToken: (token: string) => void = () => {};
  const token = new Promise<string>(resolve => { resolveToken = resolve; });
  class TestSocket {
    static OPEN = 1;
    readyState = 1;
    onopen = async () => {};
    onclose = (_event: {code:number;reason:string}) => {};
    constructor() { socket = this; }
    send(value: string) { sent.push(value); }
    close(code: number) { assert.equal(code, 1000); this.readyState = 3; }
  }
  globalThis.WebSocket = TestSocket as unknown as typeof WebSocket;
  try {
    const client = new GeminiLiveClient({ relayUrl:'wss://example.invalid', getAccessToken:()=>token, systemInstruction:'test', onStateChange:()=>{}, onError:()=>assert.fail('unexpected error') });
    (client as unknown as {openSocket:()=>void}).openSocket();
    const opening = socket!.onopen();
    client.stop();
    resolveToken('token-never-send');
    await opening;
    socket!.onclose({code:1008,reason:'Unauthorized'});
    assert.deepEqual(sent, []);
    assert.equal(client.getState(), 'idle');
  } finally { globalThis.WebSocket = previous; }
});

test('turnComplete após o último áudio libera o resultado em vez de prender a fila', async () => {
  const { client, sent } = createHarness();
  // Reprodução já drenou antes de o servidor enviar turnComplete (ordem real).
  await handleMessage(client, { serverContent: { turnComplete: true } });
  assert.equal(client.sendResultText('Retorno canônico.', 'turn-current'), true);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /\[RESULTADO\] Retorno canônico/);
  await new Promise(resolve => setTimeout(resolve, 120));
});

test('resposta pronta enquanto áudio inicial toca aguarda áudio E encerramento do servidor', async () => {
  const { client, sent } = createHarness();
  Object.assign(client, { allowSpontaneousSpeech: true, enqueuePlayback: () => { Object.assign(client, { pendingSources: 1 }); } });
  await handleMessage(client, { serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AAE=' } }] } } });
  assert.equal(client.sendResultText('Pronto.', 'turn-current'), true);
  assert.equal(sent.length, 0);
  Object.assign(client, { pendingSources: 0 });
  (client as unknown as { flushNarrationQueue: () => void }).flushNarrationQueue();
  assert.equal(sent.length, 0, 'áudio terminado não é turnComplete do servidor');
  await handleMessage(client, { serverContent: { turnComplete: true } });
  assert.equal(sent.length, 1);
  await new Promise(resolve => setTimeout(resolve, 120));
});

test('turnComplete antes de drenar áudio não antecipa a narração', async () => {
  const { client, sent } = createHarness();
  Object.assign(client, { pendingSources: 1 });
  await handleMessage(client, { serverContent: { turnComplete: true } });
  client.sendResultText('Resultado.', 'turn-current');
  assert.equal(sent.length, 0);
  Object.assign(client, { pendingSources: 0 });
  (client as unknown as { maybeReturnToListening: () => void }).maybeReturnToListening();
  assert.equal(sent.length, 1);
  await new Promise(resolve => setTimeout(resolve, 120));
});

test('interrupção remove a trava da geração anterior para o próximo turno', async () => {
  const { client, sent } = createHarness();
  Object.assign(client, { inputResponseInFlight: true });
  await handleMessage(client, { serverContent: { interrupted: true } });
  (client as unknown as { beginUserTurn: () => void }).beginUserTurn();
  Object.assign(client, { awaitingResult: true });
  assert.equal(client.sendResultText('Resposta nova.'), true);
  assert.equal(sent.length, 1);
  await new Promise(resolve => setTimeout(resolve, 250));
});


test('comentários reais entram sem timer e mais de três eventos continuam falando', async () => {
  const {client, sent} = createHarness();
  for (let i = 0; i < 5; i++) {
    assert.equal(client.sendCheckpointText(`Etapa real ${i}.`), true);
    assert.equal(sent.length, i + 1);
    assert.equal(JSON.parse(sent[i]).clientContent.turns[0].parts[0].text, `[CHECKPOINT] Etapa real ${i}.`);
    await handleMessage(client, {serverContent:{turnComplete:true}});
  }
});

test('fila preserva eventos reais em ordem e resultado descarta progresso pendente', async () => {
  const {client,sent}=createHarness();
  client.sendCheckpointText('Abrindo o documento.');
  client.sendCheckpointText('Li a seção de objetivos.');
  client.sendCheckpointText('Li a seção de objetivos.');
  client.sendCheckpointText('Conferindo os valores.');
  assert.equal(sent.length,1);
  await handleMessage(client,{serverContent:{turnComplete:true}});
  assert.equal(sent.length,2);
  assert.match(sent[1],/Li a seção de objetivos/);
  client.sendResultText('Revisão concluída.');
  await handleMessage(client,{serverContent:{turnComplete:true}});
  assert.equal(sent.length,3);
  assert.match(sent[2],/\[RESULTADO\]/);
  assert.equal(client.sendCheckpointText('Não pode ultrapassar o resultado.'),false);
});

test('saudações compostas usam o mesmo contrato no roteador e na saída de áudio', async () => {
  const { classifyPresenceWork } = await import('../../presence/PresenceWorkRouter');
  for (const text of ['E aí, beleza?', 'Oi, Lótus!', 'Yay!', 'Bom dia, tudo bem?', 'Perfeito!']) {
    assert.equal(classifyPresenceWork(text).kind, 'social');
    const { client } = createHarness();
    const played: string[] = [];
    Object.assign(client, { pendingUserTranscript: text, enqueuePlayback: (pcm: string) => played.push(pcm) });
    await handleMessage(client, { serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AQACAA==' } }] } } });
    assert.deepEqual(played, ['AQACAA=='], text);
    client.stop();
  }
});

test('saudação seguida de pedido não autoriza fala operacional espontânea', async () => {
  const { classifyPresenceWork } = await import('../../presence/PresenceWorkRouter');
  for (const text of ['E aí, beleza? Consulte minha agenda', 'Oi, Lótus, envie a mensagem', 'Perfeito, quanto é 2 + 2?', '123']) {
    assert.notEqual(classifyPresenceWork(text).kind, 'social');
    const { client } = createHarness();
    const played: string[] = [];
    Object.assign(client, { pendingUserTranscript: text, enqueuePlayback: (pcm: string) => played.push(pcm) });
    await handleMessage(client, { serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AQACAA==' } }] } } });
    assert.deepEqual(played, [], text);
    client.stop();
  }
});


test('perfil cliente não envia quickRead ao relay legado e mantém o caminho canônico disponível', async () => {
  const { client, sent } = createHarness();
  Object.assign(client, { config: { allowLegacyQuickReads: false } });
  const result = await client.requestQuickRead('calendar_today', { profileId: 'sara' });
  assert.equal(result.ok, false);
  assert.equal(result.errorCode, 'profile_source_not_associated');
  assert.equal(sent.length, 0);
});
