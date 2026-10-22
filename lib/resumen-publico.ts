import { aEstudio, aPieza } from "@/lib/datos/supabase";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Estudio, Pieza } from "@/lib/tipos";

// Lo que ve quien abre un enlace compartido: la marca y sus piezas (menos las descartadas). Solo servidor. Busca por el
// enlace con la clave secreta; si no existe, la cuenta está suspendida o falla algo, devuelve null (la página da 404).
const FORMA = /^[0-9a-f]{32}$/;

export async function cargarResumenPublico(token: string): Promise<{ estudio: Estudio; piezas: Pieza[] } | null> {
  if (!FORMA.test(token)) return null;
  try {
    const admin = supabaseServidor();
    const enlace = await admin.from("enlaces_resumen").select("cuenta_id").eq("token", token).maybeSingle();
    if (enlace.error || !enlace.data) return null;
    const [cuenta, piezas] = await Promise.all([
      admin.from("cuentas").select("id, slug, plan, estado, perfil").eq("id", enlace.data.cuenta_id).maybeSingle(),
      admin.from("piezas").select("*").eq("cuenta_id", enlace.data.cuenta_id).neq("estado", "descartada").order("fecha").order("hora"),
    ]);
    if (cuenta.error || !cuenta.data || cuenta.data.estado === "suspendida" || piezas.error) return null;
    const estudio = aEstudio(cuenta.data as Parameters<typeof aEstudio>[0]);
    // Del perfil sale solo lo que hace falta para dibujar las piezas: nada de datos de gestión.
    delete estudio.bajaSolicitada;
    delete estudio.pruebaHasta;
    delete estudio.fotos;
    return { estudio, piezas: (piezas.data ?? []).map(aPieza) };
  } catch {
    return null;
  }
}
