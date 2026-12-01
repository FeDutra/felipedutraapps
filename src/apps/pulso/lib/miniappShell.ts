export type PulsoMiniapp='forma'|'ritmo'|'verbo'|'eco';
export type MiniappFolder={id:string;name:string;description?:string;count?:number};
export const MINIAPP_SIDE_PANEL='right-0 md:right-auto md:w-[min(760px,calc(100vw-3rem))]';
export const MINIAPP_PANEL_BASE='fixed top-20 md:top-24 left-0 md:left-6 bottom-[210px] z-[65] pointer-events-auto overflow-hidden';
export function nextMiniapp(current:PulsoMiniapp|null,target:PulsoMiniapp){return current===target?null:target;}
