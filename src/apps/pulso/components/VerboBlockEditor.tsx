'use client';
import {Bold,Italic,Underline,Strikethrough,List,ListOrdered,Heading2,Type,Undo2,Redo2,Link2} from 'lucide-react';
import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {useCreateBlockNote,getDefaultReactSlashMenuItems,type DefaultReactSuggestionItem} from '@blocknote/react';
import {BlockNoteView} from '@blocknote/mantine';
import {verboMediaStore,type VerboMediaStore} from '../lib/verboMedia';
import {pt} from '@blocknote/core/locales';
import {BlockNoteEditor,COLORS_DEFAULT,type PartialBlock} from '@blocknote/core';
import type {VerboPart} from '../lib/verbo';
import '@blocknote/mantine/style.css';

export type VerboEditorTools={commands:DefaultReactSuggestionItem[];exportFile:(format:'pdf'|'docx',title:string,parts:VerboPart[])=>Promise<Blob>;exportHTML:(parts:VerboPart[])=>Promise<string>;insertText:(text:string)=>void;insertReference:(title:string,id:string)=>void;insertMedia:(file:File)=>Promise<void>;insertUrl:(url:string,kind:'image'|'video'|'audio'|'file')=>void};
type Props={scope?:string;paper?:boolean;onReady?:(tools:VerboEditorTools|null)=>void;part:VerboPart;disabled:boolean;onChange:(blocks:PartialBlock[],markdown:string)=>void};
const subscribeMounted=()=>()=>{};
const subscribeTheme=(listener:()=>void)=>{const observer=new MutationObserver(listener);observer.observe(document.body,{attributes:true,attributeFilter:['class']});return()=>observer.disconnect();};
export function VerboBlockEditor(props:Props){
 const mounted=useSyncExternalStore(subscribeMounted,()=>true,()=>false);
 return mounted?<Editor {...props}/>:<p role="status" className="text-xs opacity-50">abrindo escrita…</p>;
}
function Editor(props:Props){
 const snapshot=useRef(props.part);
 const [loaded,setLoaded]=useState<{part:VerboPart;media:VerboMediaStore}|null>(null),[loadError,setLoadError]=useState('');
 useEffect(()=>{let gone=false;let store:VerboMediaStore|undefined;void verboMediaStore(props.scope||'legacy').then(async media=>{store=media;const blocks=snapshot.current.blocks?await media.hydrate(snapshot.current.blocks):undefined;if(!gone)setLoaded({part:{...snapshot.current,blocks},media});else media.dispose();}).catch(()=>{if(!gone)setLoadError('não foi possível abrir a mídia local · documento original preservado');});return()=>{gone=true;store?.dispose();};},[props.scope,props.part.id]);
 if(loadError)return <p role="alert">{loadError}</p>;
 return loaded?<ReadyEditor {...props} part={loaded.part} media={loaded.media}/>:<p role="status">abrindo documento…</p>;
}
function ReadyEditor({part,disabled,onChange,onReady,paper,media}:Props&{media:VerboMediaStore}){
 const editor=useCreateBlockNote({dictionary:pt,uploadFile:file=>media.upload(file),initialContent:part.blocks?.length?part.blocks:undefined,domAttributes:{editor:{'aria-label':'texto VERBO','data-testid':'verbo-block-editor'}},animations:false});
 const initialized=useRef(false);const initial=useRef({blocks:part.blocks,text:part.text});const [error,setError]=useState('');
 const theme=useSyncExternalStore<'light'|'dark'>(subscribeTheme,()=>paper||document.body.classList.contains('pulso-theme-ivory')?'light':'dark',()=> 'dark');
 useEffect(()=>{try{if(!initial.current.blocks?.length&&initial.current.text)editor.replaceBlocks(editor.document,editor.tryParseMarkdownToBlocks(initial.current.text));initialized.current=true;}catch{queueMicrotask(()=>setError('não foi possível abrir este texto no editor · original preservado'));}return()=>{initialized.current=false;};},[editor]);
 useEffect(()=>{onReady?.({commands:getDefaultReactSlashMenuItems(editor),async exportFile(format,title,parts){const sections=await Promise.all(parts.map(p=>p.blocks?.length?media.hydrate(p.blocks):editor.tryParseMarkdownToBlocks(p.text)));const normalized=BlockNoteEditor.create({schema:editor.schema,initialContent:[{type:'heading',props:{level:1},content:title},...sections.flatMap((blocks,i)=>parts.length>1?[{type:'heading' as const,props:{level:2 as const},content:parts[i].title},...blocks]:blocks)]});const blocks=structuredClone(normalized.document);normalized._tiptapEditor.destroy();const colors={...COLORS_DEFAULT};function scanColors(value:unknown){if(!value||typeof value!=='object')return;for(const [key,item]of Object.entries(value)){if((key==='textColor'||key==='backgroundColor')&&typeof item==='string'&&/^#[0-9a-f]{6}$/i.test(item))colors[item]={text:item,background:item};else scanColors(item);}}scanColors(blocks);const options={colors,dictionary:pt,resolveFileUrl:async(url:string)=>{const response=await fetch(url);if(!response.ok)throw Error('não foi possível ler a mídia para exportação');return response.blob();}};if(format==='docx'){const {DOCXExporter,docxDefaultSchemaMappings}=await import('@blocknote/xl-docx-exporter');return new DOCXExporter(editor.schema,docxDefaultSchemaMappings,options).toBlob(blocks);}const {PDFExporter,typstDefaultSchemaMappings}=await import('@blocknote/xl-pdf-exporter');const result=await new PDFExporter(editor.schema,typstDefaultSchemaMappings,options).toPDF(blocks,{title,lang:'pt'});if(result.error)throw Error(result.compileErrors.map(e=>e.message).join('; '));return result.blob;},async exportHTML(parts){const sections=await Promise.all(parts.map(async p=>{const blocks=p.blocks?.length?await media.hydrate(p.blocks):editor.tryParseMarkdownToBlocks(p.text);return editor.blocksToHTMLLossy(blocks);}));let html=sections.join('\n');for(const url of [...new Set(html.match(/blob:[^"\s<>]+/g)||[])]){const blob=await(await fetch(url)).blob();const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});html=html.replaceAll(url,data);}return html;},insertText(text){if(disabled)return;editor.insertBlocks(editor.tryParseMarkdownToBlocks(text),editor.getTextCursorPosition().block,'after');editor.focus();},insertReference(title,id){if(disabled)return;editor.insertBlocks([{type:'paragraph',content:[{type:'link',href:'#verbo-document='+encodeURIComponent(id),content:[{type:'text',text:title,styles:{}}]}]}],editor.getTextCursorPosition().block,'after');editor.focus();},async insertMedia(file){if(disabled)return;const url=await media.upload(file);if(disabled)return;const type=file.type.startsWith('image/')?'image':file.type.startsWith('video/')?'video':file.type.startsWith('audio/')?'audio':'file';editor.insertBlocks([{type,props:{url,name:file.name}}],editor.getTextCursorPosition().block,'after');},insertUrl(url,type){if(disabled||!/^https?:\/\//i.test(url))return;editor.insertBlocks([{type,props:{url}}],editor.getTextCursorPosition().block,'after');}});return()=>onReady?.(null);},[editor,disabled,onReady,media]);
 const button='p-2 text-xs opacity-80 hover:opacity-100 disabled:opacity-25 bg-transparent border-none cursor-pointer';
 function block(type:'paragraph'|'heading'|'bulletListItem'|'numberedListItem'){editor.updateBlock(editor.getTextCursorPosition().block,type==='heading'?{type,props:{level:2}}:{type});editor.focus();}
 if(error)return <div role="alert"><p>{error}</p><textarea aria-label="texto original preservado" readOnly value={part.text} className="bg-transparent w-full min-h-48"/></div>;
 return <div className="pulso-verbo-editor">
  <div role="toolbar" aria-label="formatação de texto" className="flex flex-wrap gap-2 py-3 mb-4 sticky top-0 z-10" onMouseDown={e=>e.preventDefault()}>
   <button type="button" className={button} disabled={disabled} aria-label="negrito" onClick={()=>{editor.toggleStyles({bold:true});editor.focus();}}><Bold size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="itálico" onClick={()=>{editor.toggleStyles({italic:true});editor.focus();}}><Italic size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="título" title="título" onClick={()=>block('heading')}><Heading2 size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="texto" title="parágrafo" onClick={()=>block('paragraph')}><Type size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="lista" title="lista" onClick={()=>block('bulletListItem')}><List size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="lista numerada" title="lista numerada" onClick={()=>block('numberedListItem')}><ListOrdered size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="sublinhado" title="sublinhado" onClick={()=>{editor.toggleStyles({underline:true});editor.focus();}}><Underline size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="tachado" title="tachado" onClick={()=>{editor.toggleStyles({strike:true});editor.focus();}}><Strikethrough size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="inserir link" title="inserir link" onClick={()=>{const url=window.prompt('endereço do link');if(url&&/^https?:\/\//i.test(url)){editor.createLink(url);editor.focus();}}}><Link2 size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="desfazer" title="desfazer" onClick={()=>{editor.undo();editor.focus();}}><Undo2 size={16}/></button>
   <button type="button" className={button} disabled={disabled} aria-label="refazer" title="refazer" onClick={()=>{editor.redo();editor.focus();}}><Redo2 size={16}/></button>
   <label className="verbo-color-control" title="cor do texto"><span>A</span><input aria-label="cor do texto" type="color" defaultValue={theme==='light'?'#171613':'#fbf9f5'} disabled={disabled} onChange={e=>{editor.addStyles({textColor:e.target.value});editor.focus();}}/></label>
   <label className="verbo-color-control" title="cor de fundo do texto"><span>▰</span><input aria-label="cor de fundo do texto" type="color" defaultValue="#f6df87" disabled={disabled} onChange={e=>{editor.addStyles({backgroundColor:e.target.value});editor.focus();}}/></label>
   <button type="button" className={button} disabled={disabled} aria-label="remover cores" title="remover cores" onClick={()=>{editor.removeStyles({textColor:'default',backgroundColor:'default'});editor.focus();}}>×</button>
  </div>
  <BlockNoteView editor={editor} theme={theme} editable={!disabled} filePanel={true} sideMenu={false} onChange={()=>{if(initialized.current&&!disabled){const blocks=structuredClone(editor.document);const canonical=media.canonical(blocks);onChange(canonical,editor.blocksToMarkdownLossy(canonical));}}}/>
 </div>;
}
