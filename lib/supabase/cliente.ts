import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente de Supabase para el navegador. Usa solo la clave pública: lo que cada persona puede ver
// o cambiar lo decide la seguridad por fila de la base (supabase/migrations), no esta clave.
// Si las variables no están, la app sigue con los datos locales de demostración.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const hayBaseDeDatos = Boolean(URL && CLAVE);

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!URL || !CLAVE) throw new Error("Falta configurar Supabase (ver .env.example).");
  cliente ??= createClient(URL, CLAVE);
  return cliente;
}
