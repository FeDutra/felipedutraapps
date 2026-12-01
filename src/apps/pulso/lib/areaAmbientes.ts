import { normalizeAmbientes, type AmbienteView, type AmbienteId } from './ambientes';
// Explicit first organization of Fe's existing areas. No session migration.
export const AREA_AMBIENTES: Record<string, AmbienteId[]> = {
 area_trabalho:['business'],area_guayi:['business'],area_mena:['business'],area_bruno:['business'],area_despertar:['business'],area_modu:['business'],area_pulso:['business'],area_sistema:['business'],area_agentes:['business'],area_zigao:['business'],
 area_casa:['home'],area_viagens:['out'],area_eu:['self'],area_familia:['self'],area_criacao:['self'],area_estudo:['self'],area_habitos:['self'],area_saude:['self'],area_dinheiro:['self'],area_pessoas:['self'],area_lazer:['self'],area_futuro:['self'],area_livre:['self'],
};
export function areaAmbientes(area:{id:string;ambienteIds?:unknown}):AmbienteId[]{
 const explicit=normalizeAmbientes(area.ambienteIds);
 return explicit.length?explicit:AREA_AMBIENTES[area.id]||['self'];
}
export function areaInAmbiente(area:{id:string;ambienteIds?:unknown},view:AmbienteView){return view==='principal'||(view!=='studio'&&areaAmbientes(area).includes(view));}

// Studio has no area taxonomy of its own; LIVE must still expose existing conversations.
export function liveNavigationAmbiente(view:AmbienteView):AmbienteView{return view==='studio'?'principal':view;}
