import { MARCAS_MINIMAS, PRECIO_PLAN, precioCm } from "@/lib/precios";
import type { Plan } from "@/lib/tipos";

// Monto mensual que se le cobra a una cuenta. Siempre se calcula en el servidor con el plan y las marcas que
// figuran en la base: el navegador nunca manda un precio. `ajustes` son los precios que el dueño fijó en /admin.
export interface AjustesPrecio {
  precios?: { inicial?: number | null; avanzado?: number | null; cmPorMarca?: number; cmExtra?: number } | null;
}

export function montoMensual(
  plan: Plan,
  perfil: { marcasContratadas?: number; reelMensual?: boolean } | null,
  ajustes: AjustesPrecio | null,
): number {
  const p = ajustes?.precios ?? {};
  // Multimarcas es el plan avanzado con marcas contratadas (3 o más).
  if (plan === "avanzado" && perfil?.marcasContratadas && perfil.marcasContratadas >= MARCAS_MINIMAS) {
    return precioCm(perfil.marcasContratadas, p.cmPorMarca || undefined, p.cmExtra || undefined, perfil.reelMensual === true);
  }
  return p[plan] || PRECIO_PLAN[plan];
}
