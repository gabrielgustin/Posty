"use server";

import { haySesionAdmin } from "@/lib/admin/sesion";
import { cancelarSuscripcion, ErrorMP, mpDisponible } from "@/lib/mp/api";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

export type ResultadoBorrado = { ok: true } | { ok: false; error: string };

// Elimina una cuenta (y todo lo suyo: piezas, historial, suscripciones, cobros) desde /admin. No se puede deshacer.
// Orden pensado para no dejar cobros vivos: primero se cancela la suscripción en Mercado Pago (si falla, no se borra nada),
// después la cuenta y, si su dueño no tiene otra cuenta ni es administrador, también su usuario de ingreso.
export async function eliminarCuenta(cuentaId: string): Promise<ResultadoBorrado> {
  if (!(await haySesionAdmin())) return { ok: false, error: "Tu sesión de administración venció. Volvé a ingresar." };
  if (!hayClaveSecreta) return { ok: false, error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };
  if (typeof cuentaId !== "string" || !cuentaId) return { ok: false, error: "Falta indicar la cuenta." };

  const admin = supabaseServidor();
  const cuenta = await admin.from("cuentas").select("id, perfil").eq("id", cuentaId).maybeSingle();
  if (cuenta.error) return { ok: false, error: "No pudimos leer la cuenta. Probá de nuevo." };
  if (!cuenta.data) return { ok: true }; // ya no existe

  // Multimarcas: la cuenta principal agrupa a las demás; se borran primero las marcas.
  const marcas = await admin.from("cuentas").select("id", { count: "exact", head: true }).eq("perfil->>grupo", cuentaId);
  if (marcas.error) return { ok: false, error: "No pudimos revisar sus marcas. Probá de nuevo." };
  if (marcas.count) return { ok: false, error: `Esta cuenta tiene ${marcas.count} marca(s) asociada(s). Eliminá primero esas marcas.` };

  const vivas = await admin.from("suscripciones").select("id, id_externo").eq("cuenta_id", cuentaId).in("estado", ["pendiente", "autorizada", "pausada"]);
  if (vivas.error) return { ok: false, error: "No pudimos revisar el cobro. Probá de nuevo." };
  for (const s of vivas.data) {
    if (!s.id_externo) continue;
    if (!mpDisponible()) return { ok: false, error: "Tiene un cobro activo y Mercado Pago no está conectado: no se borró nada." };
    try {
      await cancelarSuscripcion(s.id_externo as string);
    } catch (e) {
      // Una suscripción que Mercado Pago ya no conoce no cobra.
      if (!(e instanceof ErrorMP && e.estado === 404)) {
        console.error("[admin] eliminar: cancelar cobro", e instanceof Error ? e.message : e);
        return { ok: false, error: "No pudimos cancelar el cobro en Mercado Pago. No se borró nada; probá de nuevo en un rato." };
      }
    }
  }

  const duenos = await admin.from("miembros").select("usuario_id").eq("cuenta_id", cuentaId);
  if (duenos.error) return { ok: false, error: "No pudimos leer los usuarios de la cuenta. Probá de nuevo." };

  const borrada = await admin.from("cuentas").delete().eq("id", cuentaId);
  if (borrada.error) {
    console.error("[admin] eliminar cuenta", borrada.error.message);
    return { ok: false, error: "No pudimos eliminar la cuenta. Probá de nuevo." };
  }

  // Los usuarios que se quedaron sin ninguna cuenta (y no son administradores) se borran también.
  for (const { usuario_id } of duenos.data) {
    const [otras, adm] = await Promise.all([
      admin.from("miembros").select("cuenta_id", { count: "exact", head: true }).eq("usuario_id", usuario_id),
      admin.from("administradores").select("usuario_id", { count: "exact", head: true }).eq("usuario_id", usuario_id),
    ]);
    if (!otras.error && !adm.error && !otras.count && !adm.count) await admin.auth.admin.deleteUser(usuario_id as string);
  }
  return { ok: true };
}
