'use client';
import React,{useRef,useEffect,useState} from 'react';
import {useCreateBlockNote} from '@blocknote/react';
import {BlockNoteView} from '@blocknote/mantine';
import {BlockNoteSchema,defaultBlockSpecs,type PartialBlock} from '@blocknote/core';
import {pt} from '@blocknote/core/locales';
import {Bold,Italic,Heading2,List,Link2,Image as ImageIcon,Undo2,Redo2} from 'lucide-react';
import '@blocknote/mantine/style.css';
const schema=BlockNoteSchema.create({blockSpecs:{paragraph:defaultBlockSpecs.paragraph,heading:defaultBlockSpecs.heading,bulletListItem:defaultBlockSpecs.bulletListItem,numberedListItem:defaultBlockSpecs.numberedListItem,image:defaultBlockSpecs.image}});
export default function EmailRichEditor({blocks,body,disabled,onChange}:{blocks:PartialBlock[]|null;body:string;disabled:boolean;onChange:(blocks:PartialBlock[],body:string)=>void}){
 const initial=useRef({blocks,body}),ready=useRef(false);const [insert,setInsert]=useState<'link'|'image'|null>(null),[url,setUrl]=useState('');
 const editor=useCreateBlockNote({schema,dictionary:pt,initialContent:blocks?.length?blocks:undefined,domAttributes:{editor:{'aria-label':'corpo do e-mail'}},animations:false});
 useEffect(()=>{if(!initial.current.blocks?.length)editor.replaceBlocks(editor.document,editor.tryParseMarkdownToBlocks(initial.current.body||' '));ready.current=true;return()=>{ready.current=false;};},[editor]);
 const command=(run:()=>void)=>{run();editor.focus();};
 return <div className="email-rich-editor"><div role="toolbar" aria-label="formatação do e-mail" className="app-toolbar" onMouseDown={e=>{if((e.target as HTMLElement).closest('button'))e.preventDefault();}}>
 <button type="button" aria-label="negrito" disabled={disabled} onClick={()=>command(()=>editor.toggleStyles({bold:true}))}><Bold size={17}/></button><button type="button" aria-label="itálico" disabled={disabled} onClick={()=>command(()=>editor.toggleStyles({italic:true}))}><Italic size={17}/></button><button type="button" aria-label="título" disabled={disabled} onClick={()=>command(()=>editor.updateBlock(editor.getTextCursorPosition().block,{type:'heading',props:{level:2}}))}><Heading2 size={17}/></button><button type="button" aria-label="lista" disabled={disabled} onClick={()=>command(()=>editor.updateBlock(editor.getTextCursorPosition().block,{type:'bulletListItem'}))}><List size={17}/></button><button type="button" aria-label="inserir link" disabled={disabled} onClick={()=>setInsert('link')}><Link2 size={17}/></button><button type="button" aria-label="inserir imagem por URL" disabled={disabled} onClick={()=>setInsert('image')}><ImageIcon size={17}/></button><button type="button" aria-label="desfazer" disabled={disabled} onClick={()=>command(()=>editor.undo())}><Undo2 size={17}/></button><button type="button" aria-label="refazer" disabled={disabled} onClick={()=>command(()=>editor.redo())}><Redo2 size={17}/></button></div>
 {insert&&<form className="app-toolbar" onSubmit={e=>{e.preventDefault();if(!/^https:\/\//.test(url))return;command(()=>{if(insert==='link')editor.createLink(url);else editor.insertBlocks([{type:'image',props:{url,caption:''}}],editor.getTextCursorPosition().block,'after');});setInsert(null);setUrl('');}}><input autoFocus aria-label="endereço HTTPS" type="url" placeholder="https://" className="app-input" value={url} onChange={e=>setUrl(e.target.value)}/><button type="submit" className="app-primary">inserir</button><button type="button" className="app-secondary" onClick={()=>setInsert(null)}>cancelar</button></form>}
 <BlockNoteView editor={editor} theme={document.body.classList.contains('pulso-theme-ivory')?'light':'dark'} editable={!disabled} filePanel={false} sideMenu={false} slashMenu={false} onChange={()=>{if(ready.current&&!disabled)onChange(structuredClone(editor.document),editor.blocksToMarkdownLossy(editor.document));}}/>
 </div>;
}
