// Lazy, same-origin PDF renderer. Original bytes stay in the browser.
import { createEngine } from './clawpdf-0.3.2/browser.js';
let engine, document;
self.onmessage = async ({data}) => {
  try {
    if(data.type === 'open') {
      document?.destroy();
      engine ||= await createEngine({maxRenderPixels: 6000000});
      if(data.bytes.byteLength>52428800)throw new Error('pdf too large');
      document = await engine.open(new Uint8Array(data.bytes));
      self.postMessage({type:'ready',pages:document.pageCount});
    }
    if(data.type === 'render' && document) {
      const page = document.page(data.page);
      const {width,height,rgba} = page.render({width:Math.min(1600,Math.max(320,data.width)),background:'white'});
      self.postMessage({type:'page',page:data.page,width,height,rgba,text:page.text()},[rgba.buffer]);
    }
  } catch(error) { self.postMessage({type:'error',message: error?.code === 'password' ? 'pdf protegido por senha' : 'não foi possível visualizar este pdf'}); }
};
