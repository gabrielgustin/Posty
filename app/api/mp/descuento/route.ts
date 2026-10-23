import { leerJSON } from "@/lib/ia/cuerpo";
import { dueno, fallo } from "@/lib/mp/acceso";
import { conDescuento, normalizarCodigo } from "@/lib/mp/descuento";
import { montoMensual } from "@/lib/mp/monto";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Plan } from "@/lib/tipos";

// Vista previa de un código de descuento: dice cuánto se pagaría y por cuántos meses, sin gastar ningún uso
// (el uso se gasta recién al suscribirse, en /api/mp/suscribir). Solo la persona dueña de la cuenta.
export async function POST(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, 1_000);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as { cuentaId?: unknown; codigo?: unknown } | null;
  const acceso = await dueno(request, c?.cuentaId);
  if (acceso.error) return acceso.error;

  const codigo = typeof c?.codigo === "string" ? normalizarCodigo(c.codigo) : "";
  if (!codigo) return fallo(400, "Escribí el código.");

  const admin = supabaseServidor();
  const d = await admin.from("descuentos").select("porcentaje, meses, vence, usos, usos_max, activo").eq("codigo", codigo).maybeSingle();
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  if (d.error) return fallo(500, "No pudimos revisar el código. Probá de nuevo.");
  if (!d.data || !d.data.activo) return fallo(404, "Ese código no existe o ya no está disponible.");
  if (d.data.vence && d.data.vence < hoy) return fallo(410, "Ese código venció.");
  if (d.data.usos_max != null && d.data.usos >= d.data.usos_max) return fallo(410, "Ese código ya se usó el máximo de veces.");

  const ajustes = await admin.from("ajustes").select("precios").eq("id", 1).maybeSingle();
  const perfil = (acceso.cuenta.perfil ?? {}) as { marcasContratadas?: number; reelMensual?: boolean };
  const monto = montoMensual(acceso.cuenta.plan as Plan, perfil, ajustes.data as { precios?: Record<string, number | null> } | null);
  return Response.json({ porcentaje: d.data.porcentaje, meses: d.data.meses, monto, montoConDescuento: conDescuento(monto, d.data.porcentaje) });
}
