"use client";
import React from 'react';

/** Both docks share the viewport center; the label never displaces the items. */
export function CenteredDock({title,label,children,columns=5}:{title:string;label:string;children:React.ReactNode;columns?:number}) {
  return <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-[1050px] pointer-events-auto" onClick={event=>event.stopPropagation()}>
    <h2 className="absolute bottom-full mb-12 md:mb-16 inset-x-0 text-center text-[11px] font-light tracking-[.28em] text-white/45">{title}</h2>
    <nav style={{"--dock-columns":Math.min(columns,6)} as React.CSSProperties} aria-label={label} className="pulso-centered-dock grid grid-cols-2 md:[grid-template-columns:repeat(var(--dock-columns),minmax(0,1fr))] gap-x-4 md:gap-x-8 gap-y-7 items-center justify-items-center">{children}</nav>
  </div>;
}
