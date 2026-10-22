import { SITIO } from "@/lib/sitio";
import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";

// Enlace secreto para compartir el Resumen (ver supabase/migrations/20261026000000_enlace_resumen.sql).
export const puedeCompartir = hayBaseDeDatos;
// `dominio`: el de la plataforma de la cuenta (marca blanca); sin él, el de Posty.
export const urlDelEnlace = (token: string, dominio?: string) => `${dominio ? `https://${dominio}` : SITIO}/compartido/${token}`;

export async function leerEnlace(cuentaId: string): Promise<string | null> {
  const r = await supabase().from("enlaces_resumen").select("token").eq("cuenta_id", cuentaId).maybeSingle();
  return r.error ? null : ((r.data?.token as string | undefined) ?? null);
}

// Crea el enlace o, si ya había uno, lo cambia por otro: el anterior deja de andar.
export async function crearEnlace(cuentaId: string): Promise<string> {
  const r = await supabase().rpc("crear_enlace_resumen", { p_cuenta: cuentaId });
  if (r.error || typeof r.data !== "string") throw new Error(r.error?.message ?? "No pudimos crear el enlace.");
  return r.data;
}

export async function apagarEnlace(cuentaId: string): Promise<void> {
  const r = await supabase().rpc("apagar_enlace_resumen", { p_cuenta: cuentaId });
  if (r.error) throw new Error(r.error.message);
}
