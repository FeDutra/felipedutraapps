'use client';
import React from 'react';

/** Original code-native demo artwork; never a remote asset or a publication receipt. */
export function TramaDemoArtwork({index=0}:{index?:number}) {
 const colors=['#b1bd99','#d5aa87','#a4afc8'];
 return <svg role="img" aria-label="peça demonstrativa · o olhar muda tudo" viewBox="0 0 600 600" className="w-full max-w-sm mx-auto">
   <rect width="600" height="600" fill="#24272a"/>
   <circle cx={index===1?410:300} cy="255" r="140" fill={colors[index%3]}/>
   <path d="M70 450 300 90 530 450Z" fill="none" stroke="#ece6d8" strokeWidth="2"/>
   <path d="M70 255H530M300 90V470" stroke="#ece6d8" opacity=".3"/>
   <text x="45" y="52" fill="#ece6d8" fontFamily="sans-serif" fontSize="13" letterSpacing="4">LADO ESQUERDO DO CÉREBRO</text>
   <text x="45" y="510" fill="#ece6d8" fontFamily="sans-serif" fontSize="41" fontWeight="300">o olhar muda tudo.</text>
   <text x="45" y="555" fill="#ece6d8" fontFamily="sans-serif" fontSize="12" letterSpacing="3">PROJETO DEMONSTRATIVO · NÃO PUBLICAR</text>
 </svg>;
}
