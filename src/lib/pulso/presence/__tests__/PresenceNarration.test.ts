import assert from 'node:assert/strict';
import test from 'node:test';
import {presenceDirectAnswer} from '../PresenceDirectAnswer';
import {presenceProgressNarration} from '../PresenceProgressNarration';
import {classifyPresenceWork} from '../PresenceWorkRouter';

test('cálculos simples são locais, inclusive transcrição por extenso',()=>{
 for(const phrase of ['Quanto é 3 + 3?','Quanto é três mais três?','3+3','Calcule 2 vezes 3']) {
  assert.equal(presenceDirectAnswer(phrase),'O resultado é 6.');
  assert.equal(classifyPresenceWork(phrase).kind,'local_answer');
 }
 assert.equal(presenceDirectAnswer('Quanto é 3,5 mais 2,5?'),'O resultado é 6.');
 assert.equal(presenceDirectAnswer('10 dividido por 0'),'Não é possível dividir por zero.');
});
test('cálculo não captura pedidos compostos, dinheiro nem código',()=>{
 for(const phrase of ['Quanto é 3+3 e envie para a Nati','3+3 reais de juros','Calcule meu imposto','process.exit()','3+3*4','1e3 + 2','Quanto devo investir?'])assert.equal(presenceDirectAnswer(phrase),null,phrase);
 assert.equal(classifyPresenceWork('Qual é o contexto do projeto?').kind,'conversation');
 assert.equal(classifyPresenceWork('Analise o contexto do projeto').kind,'deep_work');
});
test('voz aceita só comentário operacional com origem, não rótulo mecânico ou pensamento',()=>{
 for(const phase of ['heartbeat','thinking','writing','completed','start','tool','analysis',''])assert.equal(presenceProgressNarration({id:'p1',requestType:'progress_update',text:'Texto qualquer',meta:{phase,originRequestId:'r1'}}),null);
 const source={id:'p1',requestType:'progress_update',text:'Estou abrindo o Notion.',meta:{phase:'commentary',originRequestId:'r1'}};
 const result=presenceProgressNarration(source)!;
 assert.equal(result.text,source.text);assert.equal(result.requestId,'r1');
 assert.notEqual(result.key,presenceProgressNarration({...source,text:'Li o documento.'})!.key);
 assert.equal(presenceProgressNarration({...source,meta:{phase:'commentary'}}),null);
 assert.equal(presenceProgressNarration({...source,text:'toolCall: payload interno'}),null);
});
