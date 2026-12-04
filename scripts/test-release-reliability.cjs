const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'../src/apps/pulso');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');

test('meeting capture persists raw chunks before upload and retries recoverable rows',()=>{
  const hook=read('hooks/useMeetingRecorder.ts');
  const store=read('lib/meetingRecordingStore.ts');
  assert.match(hook,/await persistMeetingChunk\(/);
  assert.ok(hook.indexOf('await persistMeetingChunk(')<hook.indexOf('uploadBytesResumable('));
  assert.match(hook,/listRecoverableMeetingChunks\(contextId\)/);
  assert.match(store,/state:'captured'\|'uploading'\|'link_pending'\|'uploaded'\|'failed'/);
  assert.match(store,/uploadedKeys\.has\(key\)/);
  assert.match(store,/listPendingMeetingLinks/);
});

test('meeting rotation overlaps recorders and flushes every active recorder on stop',()=>{
  const hook=read('hooks/useMeetingRecorder.ts');
  assert.match(hook,/MEETING_CHUNK_OVERLAP_MS = 750/);
  assert.match(hook,/recordChunk\(\);\s*window\.setTimeout/);
  assert.match(hook,/\[\.\.\.activeRecordersRef\.current\]/);
  assert.match(hook,/recorder\.requestData\(\);recorder\.stop\(\)/);
});

test('accompaniment renders output attachments and reconciles steering to its parent',()=>{
  const projection=read('lib/presenceActivity.ts');
  const view=read('components/PresenceActivity.tsx');
  assert.match(projection,/steeredIntoActiveRun/);
  assert.match(projection,/parentRequestId/);
  assert.match(projection,/normalizeConversationAttachments/);
  assert.match(view,/<MessageAttachments attachments=\{activity\.attachments\}/);
});

test('attachment groups keep ordered selection, navigable preview and byte-backed downloads',()=>{
  const view=read('components/chat/MessageAttachments.tsx');
  assert.match(view,/conjunto ordenado/);
  assert.match(view,/selected:\[\.\.\.selected\],current/);
  assert.match(view,/event\.key===['"]ArrowLeft['"]/);
  assert.match(view,/event\.key===['"]ArrowRight['"]/);
  assert.match(read('components/chat/AttachmentSave.tsx'),/await fetch\(attachment\.url/);
  assert.match(read('components/chat/AttachmentSave.tsx'),/URL\.createObjectURL\(blob\)/);
  assert.match(view,/baixar todos/);
  assert.match(view,/zipSync/);
  assert.doesNotMatch(view,/target=["']_blank/);
  assert.match(view,/createPortal/);
});

test('EIXO exact target keeps canonical task-to-project selection and rejects missing IDs',()=>{
  const bench=read('components/EixoControlBench.tsx');
  assert.match(bench,/targetTask\?\.project_id\|\|requestedTarget\.projectId/);
  assert.match(bench,/tarefa não localizada · seleção atual preservada/);
  assert.match(bench,/uniqueById/);
});

test('agent dock remains actionable before conversation history resolves',()=>{
  const landing=read('components/AmbienteLanding.tsx');
  const page=read('pages/LivePage.tsx');
  assert.doesNotMatch(landing,/disabled=\{!ready\}/);
  assert.match(page,/contextId:'pulso_'\+ambienteView/);
  assert.match(page,/openclawSessionKey:'agent:main:pulso:pulso_'\+ambienteView/);
});

test('mobile conversation list uses compact area and session rhythm',()=>{
  const page=read('pages/LivePage.tsx');
  assert.match(page,/max-w-\[240px\][\s\S]*flex flex-col gap-4 overflow-y-auto/);
  assert.match(page,/flex flex-col gap-0\.5 pl-6 pb-1/);
  assert.match(page,/w-full min-h-8 py-0 text-left/);
});

test('mobile keeps direct theme access and habit glyph has no emoji presentation',()=>{
  const page=read('pages/LivePage.tsx');
  assert.match(page,/aria-label="alternar cor"/);
  assert.doesNotMatch(page,/data-mobile-secondary="true" title="Alternar Cor"/);
  assert.match(page,/hábitos'\)\) return '∿'/);
  assert.equal(/\p{Emoji}/u.test('∿'),false);
});
