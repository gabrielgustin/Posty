import { AsyncLocalStorage } from "node:async_hooks";

// Registro de errores de la IA por ruta. Cada ruta de /api, al autorizarse, deja acá la forma de anotar un
// error (acceso.registrarError); el resto del código (openrouter, fal, las rutas) solo avisa que falló.
// Anotar nunca lanza ni demora la respuesta: si no se puede, no pasa nada.

export type TipoError = "timeout" | "limite" | "proveedor" | "invalida" | "servidor" | "otro";

export type Anotador = (tipo: TipoError, estado?: number, ms?: number, modelo?: string) => void;

type Soporte = { anotar?: Anotador };
const almacen = new AsyncLocalStorage<Soporte>();
// Un mismo error puede pasar por varias capas (pedirJSON, la ruta): se anota una sola vez.
const vistos = new WeakSet<object>();

// Qué tipo de error es, para el registro. `estado` es el HTTP del proveedor, si lo hubo.
export function clasificarError(error: unknown): { tipo: TipoError; estado?: number } {
  const e = error as { name?: unknown; estado?: unknown } | null;
  if (e?.name === "TimeoutError" || e?.name === "AbortError") return { tipo: "timeout" };
  const estado = typeof e?.estado === "number" ? e.estado : undefined;
  if (e?.name === "ErrorIA" || e?.name === "ErrorFal" || estado !== undefined) {
    return estado === 429 ? { tipo: "limite", estado } : { tipo: "proveedor", estado };
  }
  return { tipo: "servidor" };
}

// Deja el anotador de esta petición (lo llama autorizarIA). Vale para todo lo que siga en la misma petición.
export function fijarAnotador(anotar: Anotador) {
  try {
    const soporte = almacen.getStore();
    if (soporte) soporte.anotar = anotar;
  } catch {
    // Sin contexto asíncrono no se registra; no es motivo para romper nada.
  }
}

export function anotarError(error: unknown, datos: { ms?: number; modelo?: string; tipo?: TipoError } = {}) {
  try {
    if (error && typeof error === "object") {
      if (vistos.has(error)) return;
      vistos.add(error);
    }
    const c = clasificarError(error);
    almacen.getStore()?.anotar?.(datos.tipo ?? c.tipo, c.estado, datos.ms, datos.modelo);
  } catch {
    // nada
  }
}

// El modelo respondió, pero no con algo que sirva (JSON roto, esquema que no valida o rechazo).
export function anotarInvalida(ms?: number, modelo?: string) {
  try {
    almacen.getStore()?.anotar?.("invalida", undefined, ms, modelo);
  } catch {
    // nada
  }
}

// Envuelve el manejador de una ruta: si lanza algo que nadie anotó, queda como error del servidor.
export function protegerRuta<A extends unknown[]>(manejador: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    return almacen.run({}, async () => {
      const inicio = Date.now();
      try {
        return await manejador(...args);
      } catch (error) {
        anotarError(error, { ms: Date.now() - inicio });
        throw error;
      }
    });
  };
}
