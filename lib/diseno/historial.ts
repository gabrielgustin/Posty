// Historial en memoria para deshacer y rehacer. Puro y genérico: guarda estados completos (son chicos).
// Los cambios seguidos sobre lo mismo (por ejemplo, escribir en un campo o mover un control deslizante)
// se unen en un solo paso con la misma `clave`.

export interface Historial<T> {
  pasado: T[];
  presente: T;
  futuro: T[];
  // Clave del último cambio, para unir los siguientes. Se pierde al deshacer o rehacer.
  clave?: string;
}

export const LIMITE_HISTORIAL = 100;

export const crearHistorial = <T>(inicial: T): Historial<T> => ({ pasado: [], presente: inicial, futuro: [] });

export function registrar<T>(h: Historial<T>, nuevo: T, clave?: string): Historial<T> {
  if (Object.is(nuevo, h.presente)) return h;
  if (clave && clave === h.clave && h.pasado.length > 0) return { ...h, presente: nuevo, futuro: [] };
  return { pasado: [...h.pasado, h.presente].slice(-LIMITE_HISTORIAL), presente: nuevo, futuro: [], clave };
}

export const puedeDeshacer = (h: Historial<unknown>) => h.pasado.length > 0;
export const puedeRehacer = (h: Historial<unknown>) => h.futuro.length > 0;

export function deshacer<T>(h: Historial<T>): Historial<T> {
  if (!puedeDeshacer(h)) return h;
  return { pasado: h.pasado.slice(0, -1), presente: h.pasado[h.pasado.length - 1], futuro: [h.presente, ...h.futuro] };
}

export function rehacer<T>(h: Historial<T>): Historial<T> {
  if (!puedeRehacer(h)) return h;
  return { pasado: [...h.pasado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) };
}
