'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require('playwright');
const {MEETING_PROCESS_ENDPOINT,MEETING_PROCESS_ORIGIN,WORKBENCH_ORIGIN,BUSINESS_PREVIEW_CSP}=require('./preview-security.cjs');

(async()=>{
 assert.equal(MEETING_PROCESS_ORIGIN,'https://us-central1-felipedutraapps.cloudfunctions.net');
 const connectSources=BUSINESS_PREVIEW_CSP.split(';')[0].trim().split(/\s+/).slice(1);
 assert.equal(connectSources.includes(MEETING_PROCESS_ORIGIN),true);
 assert.equal(connectSources.includes(WORKBENCH_ORIGIN),true);
 assert.doesNotMatch(BUSINESS_PREVIEW_CSP,/\*\.cloudfunctions\.net/);
 const server=http.createServer((request,response)=>{
  response.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':BUSINESS_PREVIEW_CSP,'cache-control':'no-store'});
  response.end(`<!doctype html><meta charset="utf-8"><body data-result="pending"><script>
  fetch(${JSON.stringify(MEETING_PROCESS_ENDPOINT)},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({probe:'transport-only'})})
   .then(response=>{document.body.dataset.result='status-'+response.status;})
   .catch(error=>{document.body.dataset.result='error-'+error.message;});
  </script></body>`);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address(),pageOrigin=`http://127.0.0.1:${address.port}`;
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']});
 const page=await browser.newPage();
 const requests=[];
 await page.route(MEETING_PROCESS_ENDPOINT,async route=>{
  const request=route.request();requests.push({method:request.method(),url:request.url(),body:request.postData()});
  const cors={'access-control-allow-origin':pageOrigin,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'};
  if(request.method()==='OPTIONS')await route.fulfill({status:204,headers:cors,body:''});
  else await route.fulfill({status:401,headers:{...cors,'content-type':'application/json'},body:JSON.stringify({error:'transport_probe_only'})});
 });
 try{
  await page.goto(pageOrigin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.result==='status-401',null,{timeout:15000});
  const post=requests.find(request=>request.method==='POST');
  assert.ok(post,'o POST não alcançou o transporte do navegador');
  assert.equal(post.url,MEETING_PROCESS_ENDPOINT);
  assert.deepEqual(JSON.parse(post.body),{probe:'transport-only'});
  console.log(JSON.stringify({ok:true,cspOrigin:MEETING_PROCESS_ORIGIN,endpoint:MEETING_PROCESS_ENDPOINT,postReachedTransport:true,status:401,captureExecuted:false,asrExecuted:false,realEndpointCalled:false}));
 }finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error.stack);process.exit(1);});
