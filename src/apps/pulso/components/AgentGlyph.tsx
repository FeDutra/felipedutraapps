import React from 'react';

/** Canonical shapes, never OS emoji artwork. IDs remain unchanged in metadata. */
export function AgentGlyph({glyph,className=''}:{glyph?:string;className?:string}) {
 if(!glyph)return null;
 const shapes:Record<string,React.ReactNode>={
  '▪':<rect x="8" y="8" width="8" height="8" fill="currentColor" stroke="none"/>,
  '↗':<path d="M6 18 18 6M6 6h12v12"/>,
  '⚒':<><path d="m5 20 12-14M4 6l14 14M2 8l5-5 5 5-5 5z"/><path d="M13 3c4 0 7 3 8 7l-5-3-3-4Z"/></>,
  '⧉':<path d="M9 3h12v12H9zM3 9h12v12H3z"/>,
 };
 const shape=shapes[glyph];
 return shape
  ? <svg data-agent-glyph={glyph} data-glyph-renderer="svg" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="1em" height="1em" className={'inline-block align-[-.1em] shrink-0 '+className} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">{shape}</svg>
  : <span data-agent-glyph={glyph} data-glyph-renderer="text" aria-hidden="true" className={className}>{glyph}</span>;
}
