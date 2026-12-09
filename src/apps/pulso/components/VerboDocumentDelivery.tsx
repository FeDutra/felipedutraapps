'use client';
import React from 'react';
import {verboDocumentNavigationUrl,type VerboDocumentRoute} from '../lib/verboDocumentDelivery';

/** Both gestures use the same canonical ARCA consumer; no server page or copied document. */
export function VerboDocumentDelivery({route,label}:{route:VerboDocumentRoute;label:string}){
 const open=(mesa:boolean)=>window.dispatchEvent(new CustomEvent('pulso:verbo:navigate',{detail:{url:verboDocumentNavigationUrl(route,window.location.origin,mesa)}}));
 return <span data-verbo-document-delivery={route.documentId} className="flex flex-wrap gap-5 text-xs py-2">
  <button type="button" aria-label={'ver na MESA · '+label} onClick={event=>{event.stopPropagation();open(true);}}>ver na MESA</button>
  <button type="button" aria-label={'abrir no VERBO · '+label} onClick={event=>{event.stopPropagation();open(false);}}>abrir no VERBO ↗</button>
 </span>;
}
