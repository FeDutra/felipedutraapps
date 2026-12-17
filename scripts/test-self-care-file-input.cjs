const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const filename='src/apps/pulso/components/SelfCareWorkspace.tsx';
function handlerFromWorkspace(book,contextId,onBackup,onError){
 const source=fs.readFileSync(filename,'utf8'),ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let handler;
 function visit(node){if(ts.isJsxSelfClosingElement(node)&&node.tagName.getText(ast)==='input'){
  const attrs=node.attributes.properties;
  if(attrs.some(a=>ts.isJsxAttribute(a)&&a.name.getText(ast)==='type'&&a.initializer?.getText(ast)==='"file"')){
   const attr=attrs.find(a=>ts.isJsxAttribute(a)&&a.name.getText(ast)==='onChange');handler=attr?.initializer?.expression;
  }
 }ts.forEachChild(node,visit);}visit(ast);assert.ok(handler,'the real upload handler must remain testable');
 const js=ts.transpileModule('module.exports='+handler.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const module={exports:{}};new Function('book','contextId','setBackup','setError','module','exports',js)(book,contextId,onBackup,onError,module,module.exports);return module.exports;
}
test('file recovery keeps the native input after React clears currentTarget across await',async()=>{
 const book={owner:'owner-test'},backup={schema:'pulso.self-care.v1',owner:book.owner,profileId:'fe',contextId:'self-test',objects:[]};let release,received,errors=[];
 const file={size:100,text:()=>new Promise(resolve=>{release=resolve;})},input={files:[file],value:'selected-backup.json'},event={currentTarget:input};
 const handler=handlerFromWorkspace(book,'self-test',value=>received=value,error=>errors.push(error));const pending=handler(event);
 // React only defines SyntheticEvent.currentTarget during synchronous dispatch.
 event.currentTarget=null;release(JSON.stringify(backup));await pending;
 assert.deepEqual(received,backup);assert.deepEqual(errors,['']);assert.equal(input.value,'');
});
