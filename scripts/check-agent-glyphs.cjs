// Reject OS emoji rendering in canonical agent identity (not authored content).
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..');
function load(relative){const filename=path.join(root,relative);const code=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;const m=new Module(filename,module);m.filename=filename;m.paths=Module._nodeModulePaths(path.dirname(filename));m._compile(code,filename);return m.exports;}
const {AGENT_IDENTITIES}=load('src/apps/pulso/lib/assistantIdentity.ts');
const {AgentGlyph}=load('src/apps/pulso/components/AgentGlyph.tsx');
let checked=0;
for(const identity of Object.values(AGENT_IDENTITIES)){
 if(!identity.glyph)continue;
 const html=renderToStaticMarkup(React.createElement(AgentGlyph,{glyph:identity.glyph}));
 const visible=html.replace(/<[^>]*>/g,'');
 assert(!/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F]/u.test(visible),identity.name+': glyph can render as emoji');
 assert(html.includes('aria-hidden="true"'),identity.name+': decorative glyph needs accessible name outside');
 if(!visible)assert(html.includes('<svg')&&html.includes('currentColor'),identity.name+': vector glyph must inherit theme color');
 checked++;
}
console.log(checked+' canonical agent glyphs: no emoji text, accessible decoration, vectors use currentColor');

// A native symbol must not silently regress to font-dependent punctuation.
const amago=AGENT_IDENTITIES.amago;
assert.equal(amago.glyph,'⟐');
const core=renderToStaticMarkup(React.createElement(AgentGlyph,{glyph:amago.glyph}));
const legacyCore=renderToStaticMarkup(React.createElement(AgentGlyph,{glyph:'∴'}));
assert(core.startsWith('<svg')&&core.includes('data-glyph-design="amago-core-v1"'),'ÂMAGO must use its shared vector');
assert.equal(core.replace('data-agent-glyph="⟐"','data-agent-glyph="legacy"'),legacyCore.replace('data-agent-glyph="∴"','data-agent-glyph="legacy"'),'legacy marker must resolve to the same geometry');
const exported=fs.readFileSync(path.join(root,'public/identity/amago-core.svg'),'utf8');
const paths=markup=>[...markup.matchAll(/<path d="([^"]+)"/g)].map(match=>match[1]);
assert.deepEqual(paths(core),paths(exported),'export and product must share the same drawing');
console.log('ÂMAGO: native vector, same legacy geometry, matching standalone SVG');
