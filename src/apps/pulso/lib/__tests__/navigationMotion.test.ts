import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
// @ts-ignore Node's strip-types runner executes the TypeScript source directly.
import { commitNavigationChange } from '../navigationMotion.ts';

test('local navigation commits synchronously without touching the shell transaction', () => {
  const previousDocument = globalThis.document;
  let changed = false;
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: new Proxy({}, {
      get() { throw new Error('local navigation must not inspect document'); },
    }),
  });

  try {
    commitNavigationChange(() => { changed = true; });
    assert.equal(changed, true);
  } finally {
    if (previousDocument === undefined) delete (globalThis as { document?: Document }).document;
    else Object.defineProperty(globalThis, 'document', { configurable: true, value: previousDocument });
  }
});

test('LIVE keeps local surfaces out of the global fade and never auto-starts Presence', () => {
  const source = readFileSync(new URL('../../pages/LivePage.tsx', import.meta.url), 'utf8');

  assert.match(source, /useNavigationState\(true\);\n\s*const \[liveExpanded/);
  assert.doesNotMatch(source, /automaticPresenceEntry|startPresenceRef/);
  assert.doesNotMatch(source, /setAgentDockRequested\(false\)/);
  assert.match(source, /data-navigation-revision="v1\.5-local-panels"/);
  assert.equal((source.match(/data-panel-motion="local"/g) || []).length, 2);
  assert.doesNotMatch(source, /pulso:navigation-committed/);
});
