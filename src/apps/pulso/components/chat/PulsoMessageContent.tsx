'use client';

import React from 'react';
import { toRenderableConversationText } from '../../lib/conversationText';
import { ContextProjectLinks } from '../ContextProjectLinks';
import { FileText } from 'lucide-react';
import type { MesaArtifact } from '../MesaPanel';
import { PulsoQuestionCard } from './PulsoQuestionCard';
import { MessageRenderer } from './MessageRenderer';

import {parsePulsoDocument,presenceDestinations,PRESENCE_NAV_PATTERN} from '../../lib/presenceResult';
export {parsePulsoDocument} from '../../lib/presenceResult';

interface PulsoMessageContentProps {
  text: string;
  sender: 'user' | 'lotus' | 'system';
  contextId?: string;
  onOpenMesa: (artifact: MesaArtifact) => void;
}

export function PulsoMessageContent({ text, sender, contextId, onOpenMesa }: PulsoMessageContentProps) {
  const { displayText, artifact } = React.useMemo(
    () => parsePulsoDocument(sender === 'lotus' ? toRenderableConversationText(text) : text, contextId),
    [contextId, text, sender],
  );

  const question = React.useMemo(() => sender === 'lotus' ? displayText.match(/<pulso-question id="(question_[a-f0-9]{32})"(?:\s*\/>|>([\s\S]*?)<\/pulso-question>)/) : null, [displayText, sender]);
  const projectIds = React.useMemo(() => sender === 'lotus' ? [...new Set([...displayText.matchAll(/<pulso-eixo project-id="([a-f0-9-]{36})"\s*\/>/g)].map(m=>m[1]))] : [], [displayText,sender]);
  const destinations=React.useMemo(()=>sender==='lotus'?presenceDestinations(displayText).filter(t=>t.type==='bench'):[],[displayText,sender]);
  const visibleText = question ? displayText.replace(question[0], '').trim() : displayText;
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 select-text" data-message-content>
      {visibleText && <MessageRenderer text={visibleText.replace(PRESENCE_NAV_PATTERN,'').replace(/<pulso-eixo project-id="[a-f0-9-]{36}"\s*\/>/g,'').trim()} sender={sender} />}
      {question && contextId ? <PulsoQuestionCard key={`${contextId}:${question[1]}`} id={question[1]} contextId={contextId}/> : question && <MessageRenderer text={question[2]||'responda no chat'} sender={sender}/>}
      {contextId && projectIds.length > 0 && <ContextProjectLinks contextId={contextId} projectIds={projectIds} onRequestEdit={text=>window.dispatchEvent(new CustomEvent('pulso:request-context-edit',{detail:{contextId,text}}))}/>}
      {destinations.map((target,index)=><button key={index} type="button" className="text-left text-xs py-2" onClick={(event)=>{event.stopPropagation();window.dispatchEvent(new CustomEvent('pulso:presence-destination',{detail:{...target,contextId}}));}}>{target.label} ↗</button>)}
      {artifact && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenMesa(artifact);
          }}
          className="flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left outline-none transition-all hover:bg-white/10 cursor-pointer select-none group"
        >
          <div className="rounded-lg bg-black/40 p-2 transition-colors group-hover:bg-black/60">
            <FileText size={16} className="text-white/70" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Abrir Mesa</span>
            <span className="text-sm font-medium text-white">{artifact.title}</span>
          </div>
        </button>
      )}
    </div>
  );
}
