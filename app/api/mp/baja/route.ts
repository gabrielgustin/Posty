import { leerJSON } from "@/lib/ia/cuerpo";
import { dueno, fallo } from "@/lib/mp/acceso";
import { cancelarSuscripcion, ErrorMP, obtenerSuscripcion } from "@/lib/mp/api";
import { supabaseServidor } from "@/lib/supabase/servidor";

// Baja automática: cancela en Mercado Pago la suscripción de la cuenta, para que no se cobre el mes que viene.
// Solo la persona dueña de la cuenta. La cuenta sigue activa hasta el fin del período ya pagado (la fecha del próximo
// cobro, que se anota antes de cancelar). Si Mercado Pago falla, no se cancela nada y se avisa: así no queda la baja
// registrada en Posty con el cobro todavía vivo. Sin suscripción (cobro manual o marca extra) responde ok sin tocar nada.
// Lo usan también "Eliminar mi cuenta" (para no seguir cobrando a una cuenta borrada) y "Pedir la baja".
export async function POST(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, 2_000);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as { cuentaId?: unknown } | null;
  const acceso = await dueno(request, c?.cuentaId, "darla de baja");
  if (acceso.error) return acceso.error;
  const { cuenta } = acceso;

  const admin = supabaseServidor();
  const viva = await admin
    .from("suscripciones")
    .select("id, id_externo, estado")
    .eq("cuenta_id", cuenta.id)
    .in("estado", ["pendiente", "autorizada", "pausada"])
    .maybeSingle();
  if (viva.error) {
    console.error("[mp] baja: leer suscripción", viva.error.message);
    return fallo(500, "No pudimos procesar la baja. Probá de nuevo.");
  }
  if (!viva.data?.id_externo) return Response.json({ ok: true, suscripcion: false, hasta: null });

  try {
    // El próximo cobro es el fin del período pagado. En la prueba gratis, el fin de la prueba. ("2026-11-21T10:09:35.000-04:00")
    const mp = await obtenerSuscripcion(viva.data.id_externo);
    const hasta = mp.status === "authorized" || mp.status === "paused" ? (mp.next_payment_date?.slice(0, 10) ?? null) : null;
    await cancelarSuscripcion(viva.data.id_externo);
    const g = await admin
      .from("suscripciones")
      .update({ estado: "cancelada", vigente_hasta: hasta, actualizada: new Date().toISOString() })
      .eq("id", viva.data.id);
    if (g.error) console.error("[mp] baja: guardar", g.error.message); // ya se canceló en Mercado Pago: el aviso lo corrige
    return Response.json({ ok: true, suscripcion: true, hasta });
  } catch (e) {
    console.error("[mp] baja", e instanceof Error ? e.message : e);
    // Una suscripción que Mercado Pago ya no conoce no cobra: se da por cancelada.
    if (e instanceof ErrorMP && e.estado === 404) {
      await admin.from("suscripciones").update({ estado: "cancelada", actualizada: new Date().toISOString() }).eq("id", viva.data.id);
      return Response.json({ ok: true, suscripcion: true, hasta: null });
    }
    return fallo(502, "No pudimos cancelar el cobro en Mercado Pago. Probá de nuevo en un rato; tu cuenta no se modificó.");
  }
}
