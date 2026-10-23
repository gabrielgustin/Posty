import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";

// Llamadas desde el navegador al cobro con Mercado Pago. El servidor comprueba la sesión y que seas la persona
// dueña de la cuenta; el monto lo calcula él, acá nunca viaja un precio.
async function cabeceras() {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const { data } = await supabase().auth.getSession();
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  return headers;
}

export const cobroDisponible = hayBaseDeDatos;

export type EstadoCobro = "pendiente" | "autorizada" | "pausada" | "cancelada" | null;

export interface DatosCobro {
  estado: EstadoCobro;
  monto: number | null;
  vigenteHasta: string | null;
  montoPrevisto: number; // lo que se cobraría por mes, calculado por el servidor
  primerCobro: string | null; // AAAA-MM-DD; null = se cobra desde ya
}

// `rapido` no consulta a Mercado Pago (para el aviso del panel, que se mira en cada pantalla).
export async function estadoDeLaSuscripcion(cuentaId: string, rapido = false): Promise<DatosCobro | null> {
  try {
    const r = await fetch(`/api/mp/suscribir?cuentaId=${encodeURIComponent(cuentaId)}${rapido ? "&rapido=1" : ""}`, { headers: await cabeceras() });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// Devuelve el enlace de Mercado Pago donde la persona autoriza el cobro, o el motivo del fallo.
export async function pedirSuscripcion(cuentaId: string, email?: string, codigo?: string): Promise<{ url: string } | { error: string }> {
  try {
    const r = await fetch("/api/mp/suscribir", { method: "POST", headers: await cabeceras(), body: JSON.stringify({ cuentaId, email, codigo: codigo || undefined }) });
    const dato = (await r.json().catch(() => ({}))) as { url?: string; error?: string; detalle?: string };
    if (r.ok && dato.url) return { url: dato.url };
    return { error: `${dato.error ?? "No pudimos abrir Mercado Pago. Probá de nuevo."}${dato.detalle ? ` (${dato.detalle})` : ""}` };
  } catch {
    return { error: "No pudimos conectar. Probá de nuevo." };
  }
}

export interface VistaDescuento {
  porcentaje: number;
  meses: number;
  monto: number;
  montoConDescuento: number;
}

// Cuánto se pagaría con un código, sin gastarlo. El servidor calcula los montos.
export async function probarDescuento(cuentaId: string, codigo: string): Promise<VistaDescuento | { error: string }> {
  try {
    const r = await fetch("/api/mp/descuento", { method: "POST", headers: await cabeceras(), body: JSON.stringify({ cuentaId, codigo }) });
    const dato = (await r.json().catch(() => ({}))) as Partial<VistaDescuento> & { error?: string };
    if (r.ok && dato.porcentaje != null) return dato as VistaDescuento;
    return { error: dato.error ?? "No pudimos revisar el código. Probá de nuevo." };
  } catch {
    return { error: "No pudimos conectar. Probá de nuevo." };
  }
}

// Cancela el cobro en Mercado Pago (baja automática). `hasta` = último día del período pagado (AAAA-MM-DD) si lo hay; `cancelado` = había una suscripción y quedó cancelada.
// Con la base conectada es obligatorio que salga bien: si falla, quien llama no debe registrar la baja ni borrar nada.
export async function cancelarCobro(cuentaId: string): Promise<{ ok: true; hasta: string | null; cancelado: boolean } | { ok: false; error: string }> {
  if (!cobroDisponible) return { ok: true, hasta: null, cancelado: false }; // demo local: no hay cobro que cancelar
  try {
    // Sin sesión (demo con la base conectada) tampoco hay cobro: no se llama al servidor.
    const { data } = await supabase().auth.getSession();
    if (!data.session) return { ok: true, hasta: null, cancelado: false };
    const r = await fetch("/api/mp/baja", { method: "POST", headers: await cabeceras(), body: JSON.stringify({ cuentaId }) });
    const dato = (await r.json().catch(() => ({}))) as { ok?: boolean; hasta?: string | null; suscripcion?: boolean; error?: string };
    if (r.ok && dato.ok) return { ok: true, hasta: dato.hasta ?? null, cancelado: dato.suscripcion === true };
    return { ok: false, error: dato.error ?? "No pudimos cancelar el cobro. Probá de nuevo." };
  } catch {
    return { ok: false, error: "No pudimos conectar. Probá de nuevo." };
  }
}
