import React from 'react';
import {conversationUserLabel} from '../../lib/conversationActor';
import type {VerifiedActor} from '../../services/clientAccessApi';
/** Shared across LIVE, split and contextual surfaces. No current-viewer fallback. */
export function ConversationUserIdentity({message,voice=false}:{message:{actor?:VerifiedActor;userName?:string};voice?:boolean}){return <>{conversationUserLabel(message)}{voice?' · voz':''}</>;}
