export const AMBIENTES = ['business', 'studio', 'self', 'home', 'out'] as const;
export type AmbienteId = typeof AMBIENTES[number];
export type AmbienteView = AmbienteId | 'principal';
export const AMBIENTE_LABELS: Record<AmbienteView, string> = {
  principal: 'Principal', business: 'Business', studio: 'Studio', self: 'Self', home: 'Home', out: 'Out',
};
export interface AmbienteMembership {
  originAmbiente?: AmbienteId;
  ambienteIds?: AmbienteId[];
}
export function isAmbiente(value: unknown): value is AmbienteId {
  return typeof value === 'string' && (AMBIENTES as readonly string[]).includes(value);
}
export function normalizeAmbientes(values: unknown): AmbienteId[] {
  return Array.isArray(values) ? [...new Set(values.filter(isAmbiente))] : [];
}
export function belongsToAmbiente(session: AmbienteMembership, view: AmbienteView): boolean {
  return view === 'principal' || normalizeAmbientes(session.ambienteIds).includes(view);
}
export function initialAmbienteMembership(view: AmbienteView): AmbienteMembership {
  return view === 'principal' ? {} : { originAmbiente: view, ambienteIds: [view] };
}
