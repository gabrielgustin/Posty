import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente de Supabase con la clave SECRETA: se salta la seguridad por fila. Solo para el servidor, y solo para
// lo que ninguna persona puede hacer por sí misma (registrar cobros de Mercado Pago, suspender o reactivar cuentas).
// Nunca importar desde un componente ni exponer la clave en una variable NEXT_PUBLIC_.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.SUPABASE_SECRET_KEY;

export const hayClaveSecreta = Boolean(URL && CLAVE);

let cliente: SupabaseClient | null = null;

export function supabaseServidor(): SupabaseClient {
  if (!URL || !CLAVE) throw new Error("Falta SUPABASE_SECRET_KEY (ver .env.example).");
  cliente ??= createClient(URL, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  return cliente;
}
