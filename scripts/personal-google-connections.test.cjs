const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{Readable}=require('node:stream');
const {createPersonalConnectionsResolver,googleConnectionPlan,OWNER_EMAIL,NATI_EMAIL}=require('./personal-connections-domain.cjs');
const {createMailConnectionsApi}=require('./mail-connections-api.cjs');
const {createVinculoMailApi}=require('./vinculo-mail-api.cjs');
const fe={uid:'uid-fe',email:OWNER_EMAIL,email_verified:true},nati={uid:'uid-nati',email:NATI_EMAIL,email_verified:true};
const resolveAccount=createPersonalConnectionsResolver({profileReader:async()=>({id:'nati',kind:'personal',primaryEmail:NATI_EMAIL,primaryUid:nati.uid}),ownerReader:async()=>fe});
const req=(body,profileId='nati')=>Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]),{method:'POST',headers:{authorization:'Bearer test','x-pulso-client-profile':profileId}});
const res=()=>({status:0,body:null,writeHead(status){this.status=status;},end(text){this.body=JSON.parse(text);}});
async function call(handler,input,profileId='nati',url='/api/pulso/mail-connections'){const r=res();assert.equal(await handler(req(input,profileId),r,url),true);return r;}
const root=()=>fs.mkdtempSync(path.join(os.tmpdir(),'pulso-google-owner-test-'));
test('verified profile resolves own primary account and Fe operator never inherits Fe email in Nati',async()=>{
 assert.equal((await resolveAccount(fe,'fe')).email,OWNER_EMAIL);
 assert.equal((await resolveAccount(nati,'nati')).email,NATI_EMAIL);
 const operated=await resolveAccount(fe,'nati');assert.equal(operated.email,NATI_EMAIL);assert.equal(operated.ownerUid,nati.uid);assert.equal(operated.actorRole,'operator');
 await assert.rejects(resolveAccount(nati,'fe'),/pertence/);await assert.rejects(resolveAccount({...nati,uid:'wrong-uid'},'nati'),/pertence/);await assert.rejects(resolveAccount({...fe,uid:'wrong-uid'},'fe'),/pertence/);await assert.rejects(resolveAccount(fe,'sara'),/associe/);
});
test('Google plans keep existing Fe IMAP bucket and use account-specific shared-app Workspace buckets',async()=>{
 const f=await resolveAccount(fe,'fe'),n=await resolveAccount(fe,'nati');
 assert.equal(googleConnectionPlan(f).client,'pulso-mail');assert.equal(googleConnectionPlan(n).client,'default');
 const p=googleConnectionPlan(n);assert.ok(p.args.includes(NATI_EMAIL));assert.ok(!p.args.includes(OWNER_EMAIL));assert.deepEqual(p.services,['gmail','calendar','drive','docs','sheets','contacts']);
});
test('Nati registry cannot report Fe token or Fe SnappyMail receipt as her connection',async()=>{
 const handler=createMailConnectionsApi({verify:async()=>fe,resolveAccount,root:root(),runner:async()=>({accounts:[{email:OWNER_EMAIL,client:'default',services:['gmail']},{email:OWNER_EMAIL,client:'pulso-mail',scopes:['https://mail.google.com/']}]}),receiptReader:async()=>({account:OWNER_EMAIL,authenticated:true,mailboxRendered:true})});
 const r=await call(handler,{action:'list'});assert.equal(r.status,200);assert.equal(r.body.primaryEmail,NATI_EMAIL);assert.equal(r.body.googleConnected,false);assert.equal(r.body.imapConsent,false);assert.equal(r.body.webmailConnected,false);assert.equal(r.body.accounts[0].email,NATI_EMAIL);assert.equal(JSON.stringify(r.body).includes(OWNER_EMAIL),false);
});
test('Fe operator and Nati share one Nati metadata registry, separate from Fe',async()=>{
 let actor=fe;const handler=createMailConnectionsApi({verify:async()=>actor,resolveAccount,root:root(),runner:async()=>({accounts:[]})});
 const account={email:NATI_EMAIL,label:'Nati pessoal',provider:'google',context:'pessoal',purpose:'organizar minha rotina'};
 let r=await call(handler,{action:'save',revision:0,account});assert.equal(r.status,200);
 actor=nati;r=await call(handler,{action:'list'});assert.equal(r.body.revision,1);assert.equal(r.body.accounts[0].label,'Nati pessoal');
 actor=fe;r=await call(handler,{action:'list'},'fe');assert.equal(r.body.revision,0);assert.equal(r.body.primaryEmail,OWNER_EMAIL);
 r=await call(handler,{action:'save',revision:1,account:{...account,email:OWNER_EMAIL}});assert.equal(r.status,403);
});
test('OAuth callback binds initiator, selected profile, expected account and state before exchange',async()=>{
 let actor=fe;const calls=[];const runner=async args=>{calls.push(args);if(args.includes('--step=1')){const url=new URL('https://accounts.google.com/o/oauth2/auth');url.searchParams.set('redirect_uri','http://127.0.0.1:45451/oauth2/callback');url.searchParams.set('state','scoped-state');url.searchParams.set('login_hint',NATI_EMAIL);return {auth_url:url.href};}return {email:NATI_EMAIL};};
 const handler=createMailConnectionsApi({verify:async()=>actor,resolveAccount,root:root(),runner});
 let r=await call(handler,{action:'oauth-start',connection:'workspace'});assert.equal(r.status,200);assert.equal(r.body.account,NATI_EMAIL);assert.ok(r.body.services.includes('drive'));
 const callbackUrl='http://127.0.0.1:45451/oauth2/callback?state=scoped-state&code=not-real-test-code';
 actor=nati;r=await call(handler,{action:'oauth-finish',callbackUrl});assert.equal(r.status,400);assert.equal(calls.length,1);
 actor=fe;r=await call(handler,{action:'oauth-finish',callbackUrl:callbackUrl.replace('scoped-state','wrong-state')});assert.equal(r.status,400);assert.equal(calls.length,1);
 r=await call(handler,{action:'oauth-finish',callbackUrl});assert.equal(r.status,200);assert.equal(calls.length,2);assert.ok(calls[1].includes(NATI_EMAIL));assert.equal(r.body.consentSaved,true);
 r=await call(handler,{action:'oauth-finish',callbackUrl});assert.equal(r.status,400);assert.equal(calls.length,2);
});
test('OAuth start rejects a Google login hint for another account',async()=>{
 const handler=createMailConnectionsApi({verify:async()=>fe,resolveAccount,root:root(),runner:async()=>({auth_url:'https://accounts.google.com/o/oauth2/auth?state=x&redirect_uri=http%3A%2F%2F127.0.0.1%3A45451%2Foauth2%2Fcallback&login_hint='+OWNER_EMAIL})});
 assert.equal((await call(handler,{action:'oauth-start'})).status,500);
});
test('Gmail requests bind account to verified profile and refuse caller-chosen accounts',async()=>{
 const reads=[];let actor=fe;const handler=createVinculoMailApi({verify:async()=>actor,resolveAccount,reader:async(args,scope)=>{reads.push({args,scope});return {messages:[]};}});
 let r=await call(handler,{action:'list'},'nati','/api/pulso/vinculo/mail');assert.equal(r.status,200);assert.equal(r.body.account,NATI_EMAIL);assert.equal(reads[0].scope.email,NATI_EMAIL);
 actor=nati;r=await call(handler,{action:'list',account:OWNER_EMAIL},'nati','/api/pulso/vinculo/mail');assert.equal(r.status,403);assert.equal(reads.length,1);
 r=await call(handler,{action:'list'},'fe','/api/pulso/vinculo/mail');assert.equal(r.status,403);assert.equal(reads.length,1);
 actor=fe;r=await call(handler,{action:'labels'},'fe','/api/pulso/vinculo/mail');assert.equal(r.status,200);assert.equal(r.body.account,OWNER_EMAIL);assert.equal(reads[1].scope.email,OWNER_EMAIL);
});
test('uncertain Google exchange cannot replay the same authorization code',async()=>{
 let starts=0,exchanges=0;const handler=createMailConnectionsApi({verify:async()=>fe,resolveAccount,root:root(),runner:async args=>{if(args.includes('--step=1')){starts++;return {auth_url:'https://accounts.google.com/o/oauth2/auth?state=one-use&redirect_uri=http%3A%2F%2F127.0.0.1%3A45451%2Foauth2%2Fcallback&login_hint='+NATI_EMAIL};}exchanges++;throw Error('uncertain exchange');}});
 await call(handler,{action:'oauth-start'});const callbackUrl='http://127.0.0.1:45451/oauth2/callback?state=one-use&code=not-real-test-code';
 assert.equal((await call(handler,{action:'oauth-finish',callbackUrl})).status,500);assert.equal((await call(handler,{action:'oauth-finish',callbackUrl})).status,400);assert.equal(starts,1);assert.equal(exchanges,1);
});
