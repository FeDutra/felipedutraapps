import {workbenchFetch as fetch} from '../services/workbenchTransport';
import {navigationIsCommitting} from '../lib/navigationMotion';
import { parseRitmoPreview } from '../lib/ritmo';
import { RitmoPreview } from './RitmoPreview';
import {AutoClipMesa} from './AutoClipPanel';
import {SelfCareMesa} from './SelfCareDelivery';
import {ChatbotxMesa} from './ChatbotxDelivery';
import {CorvoMesa} from './CorvoResult';
import {MeetingMesa} from './MeetingResultCard';
import {parseExactDeliveryArtifact} from '../lib/exactDelivery';
import { parseMiniappDocument, miniappSource, type RevisionRequest } from '../lib/miniappReview';
import { MiniappReview, type MiniappReviewProps } from './MiniappReview';
import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { X, Copy, Download, Edit3, Save, ChevronRight, Square, Volume2 } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {studioFileUrl,type StudioSource} from '../services/studioLibrary';
import {PdfPreview} from './chat/PdfPreview';
import {AttachmentSave,prepareOriginal,type PreparedOriginal} from './chat/AttachmentSave';

export interface MesaArtifact {
  kind?: 'response'|'portable-package'|'finance-reference'|'studio-source'|'bench-object'|'pdf-attachment';
  id: string;
  title: string;
  content: string;
  contextId?: string;
  studioSource?: StudioSource;
  benchObject?:{bench:'trama'|'vinculo'|'vetor';sourceId:string;contextId:string;ambiente:'principal'|'business'|'self'|'studio'|'home'|'out'};
  pdfAttachment?:{id:string;name:string;url:string;mimeType?:string;sizeBytes?:number};
}

function PdfAttachmentMesa({attachment}:{attachment:NonNullable<MesaArtifact['pdfAttachment']>}) {
  const [original,setOriginal]=useState<PreparedOriginal>();
  const [status,setStatus]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    let prepared:PreparedOriginal|undefined;
    setOriginal(undefined);
    setStatus('');
    void prepareOriginal(attachment,controller.signal)
      .then(value=>{
        prepared=value;
        if(controller.signal.aborted)URL.revokeObjectURL(value.url);
        else setOriginal(value);
      })
      .catch(error=>{
        if(!controller.signal.aborted)setStatus(error instanceof Error?error.message:'original indisponível');
      });
    return()=>{
      controller.abort();
      if(prepared)URL.revokeObjectURL(prepared.url);
    };
  },[attachment.id,attachment.url,attachment.name,attachment.mimeType,attachment.sizeBytes]);

  return (
    <section aria-label={`documento PDF · ${attachment.name}`} className="flex h-full min-h-0 flex-col gap-3 px-4 pb-4">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {original ? (
          <PdfPreview key={attachment.id} file={original.file} name={attachment.name} />
        ) : (
          <p role="status" className="text-xs opacity-60">{status || 'carregando pdf…'}</p>
        )}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 pt-2 text-[10px]">
        <span className="truncate opacity-50">{attachment.name}</span>
        <AttachmentSave original={original} status={original ? status : ''} onStatus={setStatus} />
      </footer>
    </section>
  );
}

function StudioSourceMesa({source}:{source:StudioSource}) {
  const url=studioFileUrl(source);
  const image=source.files.find(file=>file.name===source.preview)?.mime.startsWith('image/');
  return <section aria-label={'prévia exata · '+source.title} className="h-full flex flex-col gap-5">
    <div className="flex-1 min-h-0 overflow-hidden">{source.mode==='audio'?<audio controls src={url} className="w-full"/>:source.mode==='video'?<video controls src={url} className="w-full h-full object-contain"/>:image?<img alt={source.title} src={url} className="w-full h-full object-contain"/>:<iframe title={'prévia '+source.title} sandbox="allow-scripts" src={url} className="w-full h-full border-0 bg-white"/>}</div>
    <footer className="text-xs flex flex-wrap gap-5 items-center"><span className="opacity-55">{source.source}{source.note?' · '+source.note:''}</span>{source.files.map(file=><a key={file.name} download href={studioFileUrl(source,file.name)+(source.accessKey?'&':'?')+'download=1'}>baixar · {file.name}</a>)}</footer>
  </section>;
}

interface MesaPanelProps {
  editorContent?: React.ReactNode;
  headerActions?: React.ReactNode;
  headerContent?: React.ReactNode;
  downloadControl?: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  artifact: MesaArtifact | null;
  miniappReview?: MiniappReviewProps;
  sharedComposer?: boolean;
  onRequestRevision?: (request: RevisionRequest) => Promise<{id: string}>;
  onSave?: (id: string, content: string) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  speechState?: 'stopped' | 'preparing' | 'playing' | 'error/fallback';
  onToggleSpeech?: (id: string, content: string) => void;
}

export function MesaPanel({
  isOpen,
  editorContent,
  headerActions,
  headerContent,
  downloadControl,
  onClose,
  artifact,
  onSave,
  miniappReview,
  onRequestRevision,
  sharedComposer,
  isCollapsed,
  onToggleCollapse,
  speechState = 'stopped',
  onToggleSpeech,
}: MesaPanelProps) {
  const reduceMotion = useReducedMotion();
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (artifact) {
      setEditedContent(artifact.content);
      setIsEditing(false);
    }
  }, [artifact]);

  const [remoteContent, setRemoteContent] = useState<{id: string; content: string} | null>(null);
  const [remoteError, setRemoteError] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  useEffect(() => {
    setRemoteContent(null); setRemoteError(false);
    const source=miniappSource(artifact?.content||'');
    if (!source || !artifact) return;
    const controller = new AbortController();
    fetch(source.url, {signal: controller.signal, cache:'no-store'})
      .then(async response => {
        if (!response.ok) throw new Error('preview_unavailable');
        const raw = await response.json();
        if(source.version && (raw.contextId!==artifact.contextId || raw.projects?.length!==1 || raw.projects[0].version!==source.version))throw Error('revision_conflict');
        const payload=source.version?{schemaVersion:1,scope:raw.scope,engine:raw.projects[0].pages[0].engine,pages:raw.projects[0].pages}:raw;
        const content = '```pulso-miniapp\n' + JSON.stringify(payload) + '\n```';
        parseMiniappDocument(content); // validate before rendering
        setRemoteContent({id:artifact.id, content});
      }).catch(error => {if (error.name !== 'AbortError') setRemoteError(true);});
    return () => controller.abort();
  }, [artifact, refreshNonce]);

  if (!isOpen || !artifact) return null;

  const ritmoPreview = parseRitmoPreview(artifact.content);
  const exactDelivery=parseExactDeliveryArtifact(artifact.content);
  const meetingMatch=artifact.content.trim().match(/^<pulso-meeting context-id="([A-Za-z0-9_.:-]{1,160})" meeting-id="([A-Za-z0-9_.:-]{1,160})" \/>$/);
  let review = miniappReview;
  let previewError = remoteError;
  try {
    const document = parseMiniappDocument(remoteContent?.id === artifact.id ? remoteContent.content : artifact.content);
    if (document) review = {...document, sharedComposer, onRequestRevision: document.readOnly ? undefined : onRequestRevision, ...(remoteContent ? {onRefresh:()=>setRefreshNonce(value=>value+1)} : {})};
  } catch { previewError = true; }

  const handleCopy = () => {
    navigator.clipboard.writeText(isEditing ? editedContent : artifact.content);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([isEditing ? editedContent : artifact.content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.title.replace(/\s+/g, '_').toLowerCase()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    if (onSave) {
      onSave(artifact.id, editedContent);
    }
    setIsEditing(false);
  };

  return (
    <div className="pulso-mesa-panel pulso-surface-glass h-full w-full flex flex-col relative overflow-hidden">
        {/* Header */}
        {headerContent ?? <div className="flex items-center justify-between gap-2 px-3 sm:px-6 py-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <span className="text-[10px] font-light tracking-widest text-white/50 lowercase shrink-0">
              [ mesa ]
            </span>
            <h2 className="text-sm font-light text-white tracking-wide truncate">
              {artifact.title}
            </h2>
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {onToggleSpeech && !artifact.pdfAttachment && !review && !ritmoPreview && !isEditing && (
              <button
                onClick={() => onToggleSpeech(artifact.id, artifact.content)}
                className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
                title={speechState === 'playing' ? 'Parar leitura' : speechState === 'preparing' ? 'Preparando áudio...' : 'Ouvir documento'}
                aria-label={speechState === 'playing' ? 'Parar leitura do documento' : 'Ouvir documento'}
              >
                {speechState === 'playing' ? (
                  <Square size={14} strokeWidth={1.5} />
                ) : (
                  <Volume2
                    size={14}
                    strokeWidth={1.5}
                    className={speechState === 'preparing' ? 'animate-pulse text-white/80' : ''}
                  />
                )}
              </button>
            )}

            {!editorContent && !artifact.studioSource && !artifact.pdfAttachment && !review && !ritmoPreview && (!isEditing ? (
              <button 
                onClick={() => setIsEditing(true)}
                className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
                title="Editar"
              >
                <Edit3 size={14} />
              </button>
            ) : (
              <button 
                onClick={handleSave}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-wider text-white transition-colors bg-transparent border-none outline-none cursor-pointer font-mono"
              >
                <Save size={12} /> Salvar
              </button>
            ))}

            {!artifact.studioSource && !artifact.pdfAttachment && <button
              onClick={handleCopy}
              className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
              title="Copiar Markdown"
            >
              <Copy size={14} className={isCopied ? 'text-green-400' : ''} />
            </button>}
            
            {!artifact.studioSource && !artifact.pdfAttachment && (downloadControl ?? <button
              disabled={!!ritmoPreview}
              onClick={handleDownload}
              className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
              title="Baixar .md"
            >
              <Download size={14} />
            </button>)}
            {headerActions}

            {onToggleCollapse && (
              <button 
                onClick={onToggleCollapse}
                className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
                title="Recolher painel"
              >
                <ChevronRight size={16} />
              </button>
            )}

            <div className="w-px h-4 bg-white/10 mx-1"></div>
            
            <button 
              type="button"
              onClick={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
              aria-label="fechar LENTE"
              className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none outline-none cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>}

        {/* Content */}
        <div className={editorContent || artifact.pdfAttachment ? "flex-1 min-h-0 overflow-hidden" : "flex-1 overflow-y-auto no-scrollbar p-8"}>
          {editorContent ?? (artifact.pdfAttachment?<PdfAttachmentMesa key={artifact.id+':'+artifact.pdfAttachment.url} attachment={artifact.pdfAttachment}/>:artifact.studioSource?<StudioSourceMesa source={artifact.studioSource}/>:!remoteContent && artifact.content.startsWith('<pulso-miniapp src=') && !remoteError ? <p role="status">abrindo o resultado…</p> : previewError ? <p role="alert">Não foi possível abrir esta versão. O material original foi preservado.</p> : meetingMatch ? <MeetingMesa key={artifact.id} contextId={meetingMatch[1]} meetingId={meetingMatch[2]}/> : exactDelivery?.kind==='self-care' ? <SelfCareMesa key={artifact.id} target={exactDelivery}/> : exactDelivery?.kind==='autoclip' ? <AutoClipMesa key={artifact.id} contextId={exactDelivery.contextId} projectId={exactDelivery.projectId} objectId={exactDelivery.objectId} revision={exactDelivery.revision}/> : exactDelivery?.kind==='corvo' ? <CorvoMesa key={artifact.id} contextId={exactDelivery.contextId} objectId={exactDelivery.objectId} revision={exactDelivery.revision}/> : exactDelivery?.kind==='chatbotx' ? <ChatbotxMesa key={artifact.id} target={exactDelivery}/> : ritmoPreview && artifact.contextId ? <RitmoPreview key={artifact.id} {...ritmoPreview} contextId={artifact.contextId}/> : review ? <MiniappReview key={`${artifact.id}:${artifact.contextId ?? ""}`} {...review} /> : isEditing ? (
            <textarea
              value={editedContent}
              onChange={(e) => setEditedContent(e.target.value)}
              className="w-full h-full min-h-[500px] bg-transparent text-white/80 font-mono text-sm leading-relaxed outline-none border-none resize-none"
              placeholder="Edite o markdown aqui..."
              spellCheck={false}
            />
          ) : (
            <div className="pulso-mesa-document prose prose-invert prose-sm max-w-none text-white/80 font-light leading-relaxed prose-headings:font-normal prose-headings:text-white prose-a:text-blue-400 hover:prose-a:text-blue-300 prose-strong:font-medium prose-strong:text-white">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {editedContent}
              </ReactMarkdown>
            </div>
          ))}
        </div>
    </div>
  );
}
