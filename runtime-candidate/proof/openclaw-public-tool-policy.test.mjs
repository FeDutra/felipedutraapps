import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {s as allowed} from '/usr/lib/node_modules/openclaw/dist/tool-policy-match--5jlhAPZ.mjs';
import {t as pipeline} from '/usr/lib/node_modules/openclaw/dist/tool-policy-pipeline-CUnSsPP_.mjs';
const proposal=JSON.parse(await readFile(new URL('../lotus-conversa-tools.proposed.json',import.meta.url),'utf8'));
const policy=proposal.agents.entries['lotus-conversa'].tools;
test('real installed matcher: empty allowlist is not a deny, universal deny blocks native/plugin/unknown names',()=>{
 assert.equal(allowed('exec',{allow:[]}),true);
 for(const name of ['exec','terminal','node_exec','gateway','browser','apply_patch','sessions_send','subagents','file_write','unknown_future_tool'])assert.equal(allowed(name,policy),false,name);
});
test('real installed host pipeline removes tools without changing chat model or other agents',()=>{
 const tools=['exec','terminal','browser','apply_patch','node_exec'].map(name=>({name}));
 const out=pipeline({tools,toolMeta:()=>undefined,warn:()=>{},steps:[{policy,label:'agents.entries.lotus-conversa.tools',source:{kind:'agent'}}]});
 assert.deepEqual(out,[]);assert.deepEqual(Object.keys(proposal.agents.entries),['lotus-conversa']);assert.equal(proposal.agents.entries['lotus-conversa'].model,undefined);
});
