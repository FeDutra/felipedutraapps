'use client';
import {parseRitmoDocument,validateRitmoMedia,activeRitmoSequence,type RitmoDocument} from '../lib/ritmoDocument';
import {RITMO_ENGINE_ASSET_BASE,type RitmoAsset} from '../lib/ritmo';
type Api={execute:(command:string,params?:Record<string,unknown>)=>Promise<unknown>;request:(method:string,params?:Record<string,unknown>)=>Promise<unknown>;importFiles:(files:File[])=>Promise<{errors?:unknown[];paths?:string[]}>;openProject:(file:File)=>Promise<unknown>;readFile:(path:string)=>Promise<Uint8Array>;};
type Module={default:(options:{module_or_path:string})=>Promise<unknown>;start:(canvas:string)=>Promise<unknown>};
let loading:Promise<Api>|undefined,lease=0,tail=Promise.resolve();
function serial<T>(fn:()=>Promise<T>){const task=tail.then(fn,fn);tail=task.then(()=>{},()=>{});return task;}

function engine(){return loading??=(async()=>{
 // Same-document host contract: no iframe and no vendor menus in the product surface.
 let previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
 // FilmCraft creates a hidden text-agent beside its canvas. Keep the whole
 // same-document engine host inert before startup, not only the canvas after
 // ready: otherwise that input can steal the composer's first mobile tap.
 const host=document.createElement('div');host.dataset.pulsoEngineHost='ritmo';host.inert=true;host.setAttribute('aria-hidden','true');
 const canvas=document.createElement('canvas');canvas.id='pulso-ritmo-native-engine';canvas.dataset.host='page';canvas.setAttribute('aria-hidden','true');canvas.tabIndex=-1;
 Object.assign(canvas.style,{position:'fixed',left:'-12000px',top:'0',width:'960px',height:'640px',pointerEvents:'none'});host.append(canvas);document.body.append(host);
 const trackFocus=(event:FocusEvent)=>{if(event.target instanceof HTMLElement&&!host.contains(event.target))previousFocus=event.target;};document.addEventListener('focusin',trackFocus);
 let fail:(e:Error)=>void=()=>{};
 const ready=new Promise<void>((resolve,reject)=>{fail=reject;canvas.addEventListener('filmcraft:ready',()=>resolve(),{once:true});canvas.addEventListener('filmcraft:failed',()=>reject(Error('O motor não iniciou neste navegador.')),{once:true});});
 void ready.catch(()=>{});
 const timeout=setTimeout(()=>fail(Error('O motor demorou a iniciar. Sua timeline e seus arquivos foram preservados.')),45000);
 try{const url=RITMO_ENGINE_ASSET_BASE+'/filmcraft_web.js';const mod=await import(/* webpackIgnore: true */ url) as Module;await mod.default({module_or_path:RITMO_ENGINE_ASSET_BASE+'/filmcraft_web_bg.wasm'});await mod.start(canvas.id);await ready;canvas.tabIndex=-1;canvas.inert=true;if(document.activeElement instanceof HTMLElement&&host.contains(document.activeElement)){document.activeElement.blur();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}const api=(window as Window&{filmcraft?:Api}).filmcraft;if(!api)throw Error('O controle do motor não ficou disponível.');return api;}catch(e){host.remove();loading=undefined;throw e;}finally{clearTimeout(timeout);document.removeEventListener('focusin',trackFocus);}
 })();}
export type NativeSession={snapshot:()=>Promise<{blob:Blob;document:RitmoDocument}>;command:(name:string,params?:Record<string,unknown>)=>Promise<void>;frame:(seconds:number)=>Promise<Blob>;importMedia:(files:File[])=>Promise<void>;readMedia:(name:string)=>Promise<Blob>;};
export async function openRitmoNative(blob:Blob,assets:RitmoAsset[]):Promise<NativeSession>{
 const doc=parseRitmoDocument(await blob.text());validateRitmoMedia(doc,assets);const own=++lease;const f=await engine();const check=()=>{if(own!==lease)throw Error('Outra edição assumiu o motor. Reabra este projeto.');};check();
 await serial(async()=>{check();
 const imported=assets.length?await f.importFiles(assets.map(a=>new File([a.blob],a.name,{type:a.blob.type}))):{errors:[],paths:[]};check();if(imported.errors?.length)throw Error('O motor recusou uma mídia. A versão salva continua intacta.');
 // The importer owns virtual paths; relink using its actual reply, never assume imported IDs/paths.
 const paths=new Map(assets.map((a,i)=>[a.name,imported.paths?.[i]||'/files/'+a.name]));for(const i of Object.values(doc.project.items)){const media=i.kind.Media?.media.File;if(media){const name=media.path.split(/[\\/]/).pop()!;media.path=paths.get(name)||media.path;}}
 await f.openProject(new File([JSON.stringify(doc)],'ritmo.fcproj'));check();await f.execute('sequence.open',{item:activeRitmoSequence(doc).id});check();
 });
 return {
  snapshot(){return serial(async()=>{check();const path='/exports/ritmo-session-'+own+'.fcproj';await f.execute('file.saveCopy',{path});check();const bytes=Uint8Array.from(await f.readFile(path)),blob=new Blob([bytes],{type:'application/json'});return {blob,document:parseRitmoDocument(await blob.text())};});},
  command(name,params){return serial(async()=>{check();if(name==='pulso.insert'){await f.execute('timeline.place',{item:params?.item,seconds:params?.seconds||0,track:'V1',audioTrack:'A1',insert:true,matchSequence:false});}else await f.execute(name,params);check();});},
  importMedia(files){return serial(async()=>{check();const r=await f.importFiles(files);if(r.errors?.length)throw Error('Alguma mídia não pôde ser importada.');check();});},
  async readMedia(name){check();return new Blob([Uint8Array.from(await f.readFile('/files/'+name))]);},
  frame(seconds){return serial(async()=>{check();const path='/exports/ritmo-frame.jpg';await f.execute('playhead.set',{seconds});for(let attempt=0;attempt<5;attempt++){try{await f.execute('file.exportFrame',{path,format:'jpeg',target:'program',time:Math.round(seconds*254016000000)});check();return new Blob([Uint8Array.from(await f.readFile(path))],{type:'image/jpeg'});}catch(e){if(attempt===4||!(e instanceof Error)||!e.message.includes('still loading'))throw e;await new Promise(r=>setTimeout(r,200));}}throw Error('A imagem ainda não ficou pronta.');});}
 };
}
