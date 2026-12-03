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
