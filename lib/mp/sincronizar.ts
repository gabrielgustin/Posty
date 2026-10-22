import type { SupabaseClient } from "@supabase/supabase-js";
import type { EstadoCuenta } from "@/lib/tipos";
import { COBRO_VIGENTE_DIAS, decidirEstado, estadoDeMP, GRACIA_DIAS, type EstadoSuscripcion } from "./estado";
import { listarCobros, obtenerCobro, obtenerPago, obtenerSuscripcion, type CobroDeSuscripcion } from "./api";

const DIA_MS = 86_400_000;
const hoy = () => new Date().toISOString().slice(0, 10);
const sumarDias = (dia: string, n: number) => new Date(Date.parse(dia) + n * DIA_MS).toISOString().slice(0, 10);

// Guarda el estado de una suscripción que Mercado Pago acaba de informar (o que se vuelve a pedir en la tarea diaria).
export async function guardarSuscripcion(admin: SupabaseClient, idExterno: string) {
  const mp = await obtenerSuscripcion(idExterno);
  const estado = estadoDeMP(mp.status);
  const { data, error } = await admin
    .from("suscripciones")
    .update({ estado, actualizada: new Date().toISOString() })
    .eq("proveedor", "mercadopago")
    .eq("id_externo", idExterno)
    .select("cuenta_id")
    .maybeSingle();
  if (error) throw new Error(`suscripciones: ${error.message}`);
  return data?.cuenta_id as string | undefined; // sin fila: no es una suscripción creada por Posty
}

// Registra el resultado de un cobro de la suscripción. Solo cuenta los finales: aprobado (pagado) o rechazado (vencido).
async function registrarCobro(admin: SupabaseClient, c: CobroDeSuscripcion) {
  const pago = c.payment;
  if (!pago || (pago.status !== "approved" && pago.status !== "rejected")) return undefined;
  const { data, error } = await admin
    .from("suscripciones")
    .select("cuenta_id")
    .eq("proveedor", "mercadopago")
    .eq("id_externo", c.preapproval_id)
    .maybeSingle();
  if (error) throw new Error(`suscripciones: ${error.message}`);
  if (!data) return undefined;
  const r = await admin.rpc("registrar_cobro_mp", {
    p_cuenta: data.cuenta_id,
    p_pago: String(pago.id),
    p_monto: c.transaction_amount,
    p_estado: pago.status === "approved" ? "pagado" : "vencido",
    p_fecha: (c.debit_date ?? new Date().toISOString()).slice(0, 10),
  });
  if (r.error) throw new Error(`registrar_cobro_mp: ${r.error.message}`);
  if (pago.status === "approved") await guardarComision(admin, pago.id);
  return data.cuenta_id as string;
}

// Anota la comisión real y el neto de un cobro aprobado (los usa el análisis financiero). Una sola vez por cobro y sin
// romper el cobro si falla: la comisión se puede completar en la próxima consulta.
async function guardarComision(admin: SupabaseClient, idPago: number) {
  const referencia = `mp-${idPago}`;
  try {
    const f = await admin.from("cobros").select("comision").eq("referencia", referencia).maybeSingle();
    if (f.error || !f.data || f.data.comision != null) return;
    const p = await obtenerPago(idPago);
    const neto = p.transaction_details?.net_received_amount;
    const comision = (p.fee_details ?? []).reduce((s, x) => s + x.amount, 0);
    if (neto == null) return; // todavía sin liquidar: se reintenta la próxima vez
    await admin.from("cobros").update({ comision, neto }).eq("referencia", referencia);
  } catch (e) {
    console.error("[mp] comisión", referencia, e instanceof Error ? e.message : e);
  }
}

export async function guardarCobro(admin: SupabaseClient, idCobro: string) {
  return registrarCobro(admin, await obtenerCobro(idCobro));
}

// Vuelve a pedir a Mercado Pago el estado de la suscripción y todos sus cobros (red de seguridad del webhook).
export async function refrescarSuscripcion(admin: SupabaseClient, idExterno: string) {
  const cuentaId = await guardarSuscripcion(admin, idExterno);
  for (const c of await listarCobros(idExterno)) await registrarCobro(admin, c);
  return cuentaId;
}

// Aplica a la cuenta (y a sus marcas del plan Multimarcas) el estado que corresponde. Devuelve el nuevo o null.
export async function sincronizarCuenta(admin: SupabaseClient, cuentaId: string): Promise<EstadoCuenta | null> {
  const cuenta = await admin.from("cuentas").select("estado, perfil").eq("id", cuentaId).maybeSingle();
  if (cuenta.error || !cuenta.data) throw new Error(`cuentas: ${cuenta.error?.message ?? "no existe"}`);

  const sus = await admin
    .from("suscripciones")
    .select("estado")
    .eq("cuenta_id", cuentaId)
    .order("creada", { ascending: false })
    .limit(1)
    .maybeSingle();
  const desde = sumarDias(hoy(), -COBRO_VIGENTE_DIAS);
  const cobro = await admin
    .from("cobros")
    .select("id", { count: "exact", head: true })
    .eq("cuenta_id", cuentaId)
    .eq("estado", "pagado")
    .like("referencia", "mp-%")
    .gte("fecha", desde);
  // Quién puso el estado actual: el servidor (webhook y tarea diaria) no tiene usuario; la administración sí.
  const ultimo = await admin
    .from("estados_cuenta")
    .select("cambiado_por")
    .eq("cuenta_id", cuentaId)
    .order("desde", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (sus.error || cobro.error || ultimo.error) throw new Error(`lectura: ${(sus.error ?? cobro.error ?? ultimo.error)?.message}`);

  const pruebaHasta = (cuenta.data.perfil as { pruebaHasta?: string } | null)?.pruebaHasta;
  const nuevo = decidirEstado({
    actual: cuenta.data.estado as EstadoCuenta,
    suscripcion: (sus.data?.estado as EstadoSuscripcion | undefined) ?? null,
    pruebaVencida: Boolean(pruebaHasta) && hoy() > sumarDias(pruebaHasta as string, GRACIA_DIAS),
    pagoAlDia: (cobro.count ?? 0) > 0,
    suspensionManual: cuenta.data.estado === "suspendida" && ultimo.data?.cambiado_por != null,
  });
  if (!nuevo) return null;
  // Las marcas extra del plan Multimarcas cuelgan de la cuenta principal (perfil.grupo): se cobran juntas.
  const r = await admin.from("cuentas").update({ estado: nuevo }).or(`id.eq.${cuentaId},perfil->>grupo.eq.${cuentaId}`);
  if (r.error) throw new Error(`cuentas: ${r.error.message}`);
  return nuevo;
}
