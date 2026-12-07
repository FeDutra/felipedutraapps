/** Omit optional object fields; never invent null entries inside ordered arrays. */
export function sanitizeForFirestore(value: any): any {
  if (value === undefined) throw new Error('campo indefinido fora de um objeto');
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return Array.from(value, item => sanitizeForFirestore(item));
  // SDK sentinels, timestamps and Date must retain their prototype/identity.
  if (value.constructor !== Object) return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .map(([key, item]) => [key, sanitizeForFirestore(item)]));
}
