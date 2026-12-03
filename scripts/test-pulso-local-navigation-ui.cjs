process.umask(0o077);

const {parseEnv}=require('node:util');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const ROOT=process.env.PULSO_TEST_ROOT||process.cwd();
const ORIGIN=process.env.TEST_ORIGIN||'https://felipedutraapps.web.app';
const PROOF=process.env.PROOF_DIR||'/root/proofs/pulso-local-motion-20261203';
const req=require('node:module').createRequire(path.join(ROOT,'package.json'));
const {initializeApp,cert}=req('firebase-admin/app');
const {getAuth}=req('firebase-admin/auth');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild');
const {chromium}=require('/usr/lib/node_modules/openclaw/node_modules/playwright-core');

fs.mkdirSync(PROOF,{recursive:true});

async function startLocalMotionProbe(page){
  await page.evaluate(()=>{
    if(window.__pulsoLocalMotionTimer)clearInterval(window.__pulsoLocalMotionTimer);
    window.__pulsoLocalMotionObserver?.disconnect();
    const state={phases:[],root:[],panels:[]};
    window.__pulsoLocalMotionProof=state;
    const observer=new MutationObserver(()=>{const phase=document.body?.dataset.pulsoNavigationPhase;if(phase)state.phases.push(phase);});
    observer.observe(document.body,{attributes:true,attributeFilter:['data-pulso-navigation-phase']});
    window.__pulsoLocalMotionObserver=observer;
    const started=performance.now();
    const sample=()=>{
      const root=document.querySelector('[data-pulso-navigation-root]');
      if(root){const style=getComputedStyle(root);state.root.push({t:performance.now()-started,opacity:Number(style.opacity),filter:style.filter});}
      for(const panel of document.querySelectorAll('[data-panel-motion="local"], [data-eixo-project-mesa] > *')){
        const style=getComputedStyle(panel);state.panels.push({t:performance.now()-started,key:panel.getAttribute('data-panel-motion')||'contextual-mesa',transform:style.transform,opacity:Number(style.opacity),filter:style.filter});
      }
    };
    sample();
    window.__pulsoLocalMotionTimer=setInterval(sample,16);
  });
}

async function finishLocalMotionProbe(page,label){
  await page.waitForTimeout(1150);
  const proof=await page.evaluate(()=>{clearInterval(window.__pulsoLocalMotionTimer);window.__pulsoLocalMotionObserver?.disconnect();return window.__pulsoLocalMotionProof;});
  assert.deepEqual(proof.phases,[],label+' acionou transação global');
  assert.ok(proof.root.length>3,label+' sem amostras da casca');
  assert.ok(proof.root.every(sample=>sample.opacity>.98),label+' reduziu opacidade global');
  assert.ok(proof.root.every(sample=>sample.filter==='none'),label+' aplicou filtro global');
  return proof;
}

(async()=>{
  const admin=initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'pulso-local-motion-'+Date.now());
  const browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.route(ORIGIN+'/**',async route=>{
      const pathname=decodeURIComponent(new URL(route.request().url()).pathname);
      const rel=pathname.endsWith('/')?pathname+'index.html':pathname;
      const file=path.resolve(ROOT,'out','.'+rel);
      if(file.startsWith(path.resolve(ROOT,'out')+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())await route.fulfill({path:file});
      else await route.continue();
    });
    await page.addInitScript(contextId=>{
      if(window!==window.top)return;
      localStorage.setItem('pulso-ambiente-view','business');
      localStorage.setItem('pulso_active_session_id',contextId);
      localStorage.setItem('pulso_ambiente_session:business',contextId);
      localStorage.setItem('pulso-theme','ivory');
      window.__pulsoMicStarts=0;
      const media=navigator.mediaDevices;
      if(media?.getUserMedia)Object.defineProperty(media,'getUserMedia',{configurable:true,value:async()=>{window.__pulsoMicStarts+=1;throw new DOMException('blocked by navigation regression test','NotAllowedError');}});
    },'pulso_business');

    await page.goto(ORIGIN+'/pulso-release.json',{waitUntil:'domcontentloaded'});
    const release=JSON.parse(await page.locator('body').innerText());
    assert.equal(release.gitSha,require('node:child_process').execFileSync('git',['-C',ROOT,'rev-parse','HEAD'],{encoding:'utf8'}).trim());
    const env=parseEnv(fs.readFileSync(path.join(ROOT,'.env.production'),'utf8'));
    const user=await getAuth(admin).getUserByEmail('felipemachadodutra@gmail.com');
    const token=await getAuth(admin).createCustomToken(user.uid);
    const config={apiKey:env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:env.NEXT_PUBLIC_FIREBASE_APP_ID};
    const bundle=esbuild.buildSync({stdin:{contents:"import{initializeApp}from'firebase/app';import{getAuth,signInWithCustomToken}from'firebase/auth';window.signInProof=async(c,t)=>signInWithCustomToken(getAuth(initializeApp(c)),t);",resolveDir:ROOT},bundle:true,write:false,platform:'browser'}).outputFiles[0].text;
    await page.addScriptTag({content:bundle});
    await page.evaluate(async({config,token})=>window.signInProof(config,token),{config,token});
    await page.goto(ORIGIN+'/pulso/live/',{waitUntil:'domcontentloaded',timeout:120000});
    const root=page.locator('[data-pulso-navigation-root]');
    await root.waitFor();
    assert.equal(await root.getAttribute('data-navigation-revision'),'v1.5-local-panels');
    await page.locator('[data-ambiente-dock="business"][data-studio-hidden="false"]').waitFor({timeout:45000}).catch(async()=>{
      await page.locator('[data-ambiente-dock="business"]').waitFor({timeout:45000});
    });
    await page.waitForTimeout(1800);
    assert.equal(await root.getAttribute('data-presence-entry'),'false');
    assert.equal(await page.evaluate(()=>window.__pulsoMicStarts),0);
    assert.equal(await page.locator('[data-presence-active]').getAttribute('data-presence-active'),'false');

    await startLocalMotionProbe(page);
    await page.getByRole('button',{name:'expandir LIVE',exact:true}).click();
    const liveProof=await finishLocalMotionProbe(page,'abrir LIVE');
    const composer=page.getByRole('textbox',{name:'mensagem',exact:true});
    await composer.fill('rascunho preservado UX-05');

    await startLocalMotionProbe(page);
    await page.getByRole('button',{name:'abrir web',exact:true}).click();
    await page.locator('[data-panel-motion="local"]').waitFor();
    const browserProof=await finishLocalMotionProbe(page,'abrir navegador');
    assert.ok(new Set(browserProof.panels.filter(sample=>sample.key==='local').map(sample=>sample.transform)).size>1,'navegador não mostrou movimento local');
    await startLocalMotionProbe(page);
    await page.getByRole('button',{name:'recolher web',exact:true}).click();
    const browserCollapseProof=await finishLocalMotionProbe(page,'recolher navegador');
    assert.ok(new Set(browserCollapseProof.panels.filter(sample=>sample.key==='local').map(sample=>sample.transform)).size>1,'navegador não deslizou ao recolher');
    const reopenWeb=page.locator('button:has(span.writing-mode-vertical)').filter({hasText:'web'});
    await startLocalMotionProbe(page);
    await reopenWeb.click();
    const browserReopenProof=await finishLocalMotionProbe(page,'reabrir navegador');
    assert.ok(new Set(browserReopenProof.panels.filter(sample=>sample.key==='local').map(sample=>sample.transform)).size>1,'navegador não deslizou ao reabrir');
    await page.getByRole('button',{name:'fechar web',exact:true}).click();

    const splitCandidates=page.locator('[title="Clique direito: abrir ao lado"]');
    const splitIndex=await splitCandidates.evaluateAll(nodes=>nodes.findIndex(node=>!node.querySelector('span')?.className.includes('font-medium')));
    assert.ok(splitIndex>=0,'nenhuma segunda conversa disponível para split');
    const splitTarget=splitCandidates.nth(splitIndex);
    await splitTarget.locator('xpath=ancestor::div[contains(@class,"items-start")][1]').hover();
    await splitTarget.waitFor({state:'visible'});
    await startLocalMotionProbe(page);
    await splitTarget.click({button:'right'});
    await page.locator('[data-testid="pulso-split-grid"]').waitFor();
    const splitOpenProof=await finishLocalMotionProbe(page,'abrir split');
    await startLocalMotionProbe(page);
    await page.getByTitle('Fechar painel').last().click();
    await page.locator('[data-testid="pulso-split-grid"]').waitFor({state:'detached'});
    const splitCloseProof=await finishLocalMotionProbe(page,'fechar split');

    const taskId='95c74ed4-1de5-8ed3-a532-690c3cbe96d1';
    const delivery=page.locator('[data-eixo-delivery="'+taskId+'"]');
    await delivery.last().waitFor({timeout:45000});
    await startLocalMotionProbe(page);
    await delivery.last().getByRole('button',{name:/^ver na MESA ·/}).click();
    await page.locator('[data-eixo-project-mesa]').waitFor();
    const mesaProof=await finishLocalMotionProbe(page,'MESA contextual');
    assert.ok(mesaProof.panels.some(sample=>sample.key==='contextual-mesa'),'MESA contextual sem amostras locais');
    await page.getByRole('button',{name:'fechar LENTE',exact:true}).click();

    await page.getByRole('button',{name:/^trocar ambiente · Business$/}).click();
    await page.getByRole('dialog',{name:'ambientes'}).getByRole('button',{name:/Self/i}).click();
    await page.locator('[data-ambiente-dock="self"]').waitFor({timeout:15000});
    assert.equal(await root.getAttribute('data-presence-entry'),'false');
    assert.equal(await page.evaluate(()=>window.__pulsoMicStarts),0);
    await page.getByRole('button',{name:/^trocar ambiente · Self$/}).click();
    await page.getByRole('dialog',{name:'ambientes'}).getByRole('button',{name:/Self/i}).click();
    await page.locator('[data-ambiente-dock="self"]').waitFor({timeout:15000});
    assert.equal(await root.getAttribute('data-presence-entry'),'false');
    assert.equal(await page.evaluate(()=>window.__pulsoMicStarts),0);
    await page.getByRole('button',{name:/^trocar ambiente · Self$/}).click();
    await page.getByRole('dialog',{name:'ambientes'}).getByRole('button',{name:/Business/i}).click();
    await page.locator('[data-ambiente-dock="business"]').waitFor({timeout:15000});
    await page.getByRole('button',{name:'expandir LIVE',exact:true}).click();
    await composer.waitFor();
    assert.equal(await composer.inputValue(),'rascunho preservado UX-05');
    assert.equal(await page.evaluate(()=>window.__pulsoMicStarts),0);

    await page.screenshot({path:path.join(PROOF,'navigation-final.png')});
    const unexpected=errors.filter(message=>!/(?:document is sandboxed and lacks the 'allow-same-origin' flag|flushSync was called from inside a lifecycle method)/i.test(message));
    assert.deepEqual(unexpected,[]);
    const result={ok:true,gitSha:release.gitSha,viewport:await page.viewportSize(),initialDirectNavigation:true,automaticMicrophoneStarts:0,localRootFlashFree:['live','browser-open','browser-collapse','browser-reopen','split-open','split-close','contextual-mesa'],browserPanelMoved:true,splitOpenedAndClosed:true,draftRestored:true,ambienteDirectNavigation:true,sameAmbienteDirectNavigation:true,navigationRevision:await root.getAttribute('data-navigation-revision'),samples:{live:liveProof.root.length,browser:browserProof.root.length,browserCollapse:browserCollapseProof.root.length,browserReopen:browserReopenProof.root.length,splitOpen:splitOpenProof.root.length,splitClose:splitCloseProof.root.length,mesa:mesaProof.root.length}};
    fs.writeFileSync(path.join(PROOF,'ui-result.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600});
    console.log(JSON.stringify(result));
  }catch(error){await page.screenshot({path:path.join(PROOF,'failure.png')}).catch(()=>{});fs.writeFileSync(path.join(PROOF,'failure-dom.txt'),await page.locator('body').innerText().catch(()=>''),{mode:0o600});throw error;}finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exit(1);});
