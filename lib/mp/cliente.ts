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

export async function estadoDeLaSuscripcion(cuentaId: string): Promise<{ estado: EstadoCobro; monto: number | null } | null> {
  try {
    const r = await fetch(`/api/mp/suscribir?cuentaId=${encodeURIComponent(cuentaId)}`, { headers: await cabeceras() });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// Devuelve el enlace de Mercado Pago donde la persona autoriza el cobro, o el motivo del fallo.
export async function pedirSuscripcion(cuentaId: string, email?: string): Promise<{ url: string } | { error: string }> {
  try {
    const r = await fetch("/api/mp/suscribir", { method: "POST", headers: await cabeceras(), body: JSON.stringify({ cuentaId, email }) });
    const dato = (await r.json().catch(() => ({}))) as { url?: string; error?: string; detalle?: string };
    if (r.ok && dato.url) return { url: dato.url };
    return { error: `${dato.error ?? "No pudimos abrir Mercado Pago. Probá de nuevo."}${dato.detalle ? ` (${dato.detalle})` : ""}` };
  } catch {
    return { error: "No pudimos conectar. Probá de nuevo." };
  }
}
