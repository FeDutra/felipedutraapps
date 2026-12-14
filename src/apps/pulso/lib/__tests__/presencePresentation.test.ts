import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error Node's strip-types runner executes the TypeScript source directly.
import { isMicrophonePresence, presenceEntrySurface, presencePresentation } from '../presencePresentation.ts';

const empty = { legacyWorkspace: false, modularDesktop: true, benchVisible: false, companionVisible: false, mesaVisible: false };

test('modular desktop voice preserves each actually visible work surface', () => {
  for (const visible of [{benchVisible:true}, {companionVisible:true}, {mesaVisible:true}, {benchVisible:true,companionVisible:true,mesaVisible:true}]) {
    const surface=presenceEntrySurface({...empty,...visible});
    assert.equal(surface,'workspace');
    assert.deepEqual(presencePresentation(true,surface),{immersive:false,compact:true});
  }
});

test('empty or fully collapsed desktop keeps dedicated immersive entry', () => {
  assert.equal(presenceEntrySurface(empty),'live');
  assert.deepEqual(presencePresentation(true,'live'),{immersive:true,compact:false});
});

test('chat-only audio never opens the microphone workspace or immersive presentation', () => {
  assert.equal(presenceEntrySurface({...empty,purpose:'chat',benchVisible:true}),'chat');
  assert.deepEqual(presencePresentation(true,'chat'),{immersive:false,compact:false});
});

test('mobile and legacy workspace behavior stays unchanged', () => {
  assert.equal(presenceEntrySurface({...empty,modularDesktop:false,legacyWorkspace:true}),'workspace');
  assert.equal(presenceEntrySurface({...empty,modularDesktop:false,benchVisible:true}),'live');
  assert.equal(presenceEntrySurface({...empty,modularDesktop:false}),'live');
});

test('stopping voice clears both presentations without changing its stored surface', () => {
  for (const surface of ['live','workspace','chat'] as const) assert.deepEqual(presencePresentation(false,surface),{immersive:false,compact:false});
});

test('only chat-only playback depends on optional chat reading', () => {
  for (const enabled of [true,false]) {
    assert.equal(isMicrophonePresence('workspace')||enabled,true);
    assert.equal(isMicrophonePresence('live')||enabled,true);
    assert.equal(isMicrophonePresence('chat')||enabled,enabled);
  }
});
