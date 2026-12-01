export const PULSO_THEMES=['ivory','black','orange'] as const;
export type PulsoTheme=typeof PULSO_THEMES[number];
export const THEME_BACKGROUND:Record<PulsoTheme,string>={black:'#0f0f0f',orange:'#b8283e',ivory:'#fbf9f5'};
export function nextPulsoTheme(value:string):PulsoTheme{return PULSO_THEMES[(PULSO_THEMES.indexOf(value as PulsoTheme)+1)%PULSO_THEMES.length];}
export function workspaceComposerGeometry(viewport:number,expanded:boolean,mesa:boolean){const left=viewport<768?0:24;const panel=viewport<768?viewport:expanded?viewport-48:mesa?viewport/2-48:Math.min(760,viewport-48);return {left:left+panel/2,width:Math.min(760,panel)};}
export function cornerOrbGeometry(width:number,height:number){const scale=width<768?.38:width<1024?.5:width<1536?.55:.54;const radius=211*scale;return {x:width-32-radius,y:height-32-radius,scale};}
