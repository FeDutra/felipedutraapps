'use client';

import React from 'react';
import { toRenderableConversationText } from '../../lib/conversationText';
import { ContextProjectLinks } from '../ContextProjectLinks';
import {SelfCareDelivery} from '../SelfCareDelivery';
import {SELF_CARE_DELIVERY_PATTERN,selfCareTargets} from '../../lib/selfCare';
import {ChatbotxDelivery} from '../ChatbotxDelivery';
import {chatbotxTargets,CHATBOTX_DELIVERY_PATTERN} from '../../lib/chatbotx';
import { FileText } from 'lucide-react';
import type { MesaArtifact } from '../MesaPanel';
import { PulsoQuestionCard } from './PulsoQuestionCard';
import type {RenderableAttachment} from './MessageAttachments';
import { MessageRenderer } from './MessageRenderer';
import {VerboDocumentDelivery} from '../VerboDocumentDelivery';
import {projectVerboDocumentLinks} from '../../lib/verboDocumentDelivery';

import {parsePulsoDocument,presenceDestinations,deliveryDestinationError,PRESENCE_NAV_PATTERN,eixoDestinations,EIXO_DESTINATION_PATTERN} from '../../lib/presenceResult';
export {parsePulsoDocument} from '../../lib/presenceResult';

interface PulsoMessageContentProps {
  text: string;
  attachments?:RenderableAttachment[];
  sender: 'user' | 'lotus' | 'system';
  contextId?: string;
  onOpenMesa: (artifact: MesaArtifact) => void;
}

export function PulsoMessageContent({ text, sender, contextId, onOpenMesa, attachments }: PulsoMessageContentProps) {
  const { displayText, artifact } = React.useMemo(
    () => parsePulsoDocument(sender === 'lotus' ? toRenderableConversationText(text) : text, contextId),
    [contextId, text, sender],
  );

  const question = React.useMemo(() => sender === 'lotus' ? displayText.match(/<pulso-question id="(question_[a-f0-9]{32})"(?:\s*\/>|>([\s\S]*?)<\/pulso-question>)/) : null, [displayText, sender]);
  const eixoTargets = React.useMemo(() => sender === 'lotus' ? eixoDestinations(displayText) : [], [displayText,sender]);
  const destinations=React.useMemo(()=>sender==='lotus'?presenceDestinations(displayText).filter(t=>t.type==='bench'):[],[displayText,sender]);
  const care=React.useMemo(()=>sender==='lotus'?selfCareTargets(displayText):[],[displayText,sender]);
  const chatbotx=React.useMemo(()=>sender==='lotus'?chatbotxTargets(displayText):[],[displayText,sender]);
  const withoutQuestion = question ? displayText.replace(question[0], '').trim() : displayText;
  const visibleText = React.useMemo(()=>sender==='lotus'?projectVerboDocumentLinks(withoutQuestion):withoutQuestion,[sender,withoutQuestion]);
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 select-text" data-message-content>
      {visibleText && <MessageRenderer text={visibleText.replace(PRESENCE_NAV_PATTERN,'').replace(EIXO_DESTINATION_PATTERN,'').replace(CHATBOTX_DELIVERY_PATTERN,'').replace(SELF_CARE_DELIVERY_PATTERN,'').trim()} sender={sender} attachments={attachments} />}
      {question && contextId ? <PulsoQuestionCard key={`${contextId}:${question[1]}`} id={question[1]} contextId={contextId}/> : question && <MessageRenderer text={question[2]||'responda no chat'} sender={sender}/>}
      {contextId && eixoTargets.length > 0 && <ContextProjectLinks contextId={contextId} projectIds={[]} targets={eixoTargets} onRequestEdit={text=>window.dispatchEvent(new CustomEvent('pulso:request-context-edit',{detail:{contextId,text}}))}/>}
      {care.map(target=><SelfCareDelivery key={target.contextId+':'+target.objectId} target={target} onOpenMesa={onOpenMesa}/>)}
      {chatbotx.map(t=><ChatbotxDelivery key={t.contextId+':'+t.flowId} target={t} onOpenMesa={onOpenMesa}/>)}
      {destinations.map((target,index)=>target.type==='bench'&&target.verboDocument?<VerboDocumentDelivery key={index} route={target.verboDocument} label={target.label}/>:deliveryDestinationError(target)?<span key={index} role="status" className="text-xs opacity-60">{target.label} · {deliveryDestinationError(target)}</span>:<span key={index} className="flex flex-wrap gap-5 text-xs py-2">{target.sourceId&&<button type="button" onClick={(event)=>{event.stopPropagation();window.dispatchEvent(new CustomEvent('pulso:exact-delivery-preview',{detail:{...target,contextId}}));}}>ver na MESA · {target.label}</button>}<button type="button" onClick={(event)=>{event.stopPropagation();window.dispatchEvent(new CustomEvent('pulso:presence-destination',{detail:{...target,contextId}}));}}>abrir na bancada · {target.label} ↗</button></span>)}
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
