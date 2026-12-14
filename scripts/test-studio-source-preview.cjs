const{test}=require('node:test'),assert=require('node:assert/strict');
const{rewriteStudioSourceAssets}=require('../src/apps/pulso/lib/studioSourcePreview.ts');
const source={baseURL:'https://runtime.test/api/miniapps/studio-library/files/object/',accessKey:'narrow-object-grant',file:'pages/index.html',files:[{name:'assets/font.woff2'},{name:'pages/photo.png'},{name:'assets/style.css'}]};
test('project-relative and root-relative resources use the same narrow grant',()=>{
 const html='<img src="photo.png"><style>@font-face{src:url(/assets/font.woff2)}</style><link href="../assets/style.css?v=2#style">';
 const actual=rewriteStudioSourceAssets(html,source);
 assert.ok(actual.includes('src="'+source.baseURL+'pages/photo.png?access=narrow-object-grant"'));
 assert.ok(actual.includes('url("'+source.baseURL+'assets/font.woff2?access=narrow-object-grant")'));
 assert.ok(actual.includes('href="'+source.baseURL+'assets/style.css?v=2&access=narrow-object-grant#style"'));
});
test('CSS resources resolve from the CSS file, not the selected HTML',()=>{
 assert.equal(rewriteStudioSourceAssets('src:url(font.woff2)',{...source,file:'assets/style.css'}),'src:url("'+source.baseURL+'assets/font.woff2?access=narrow-object-grant")');
});
test('external, inline, fragment and uncatalogued resources are never promoted to capabilities',()=>{
 for(const value of ['https://outside.test/font.woff2','//outside.test/font.woff2','data:font/woff2;base64,AA==','#section','/api/secret','../../not-catalogued.woff2'])assert.equal(rewriteStudioSourceAssets('<a href="'+value+'">link</a>',source),'<a href="'+value+'">link</a>');
});
