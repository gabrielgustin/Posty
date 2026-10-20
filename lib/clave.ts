import { supabase } from "@/lib/supabase/cliente";

// Cambio de contraseña desde Perfil. Nunca se registran ni se devuelven contraseñas.
export const LARGO_MINIMO_CLAVE = 8;

export type MotivoClave = "corta" | "no-coinciden";

export function validarClaveNueva(
  nueva: string,
  repetida: string,
): { ok: true } | { ok: false; motivo: MotivoClave } {
  if (nueva.length < LARGO_MINIMO_CLAVE) return { ok: false, motivo: "corta" };
  if (nueva !== repetida) return { ok: false, motivo: "no-coinciden" };
  return { ok: true };
}

export async function emailDeLaSesion(): Promise<string | null> {
  try {
    const { data } = await supabase().auth.getSession();
    return data.session?.user.email ?? null;
  } catch {
    return null;
  }
}

export type ResultadoCambioClave = "ok" | "actual-incorrecta" | "misma" | "debil" | "demasiados" | "error";

type ErrorAuth = { status?: number; code?: string; message?: string } | null;

function esLimite(e: ErrorAuth) {
  return e?.status === 429 || e?.code === "over_request_rate_limit" || /rate limit|too many/i.test(e?.message ?? "");
}

export async function cambiarClaveConActual(actual: string, nueva: string): Promise<ResultadoCambioClave> {
  try {
    const email = await emailDeLaSesion();
    if (!email) return "error";
    const auth = supabase().auth;
    const { error: errActual } = await auth.signInWithPassword({ email, password: actual });
    if (errActual) {
      if (esLimite(errActual)) return "demasiados";
      return errActual.status === 400 || errActual.code === "invalid_credentials" ? "actual-incorrecta" : "error";
    }
    const { error } = await auth.updateUser({ password: nueva });
    if (error) {
      if (esLimite(error)) return "demasiados";
      if (error.code === "same_password") return "misma";
      if (error.code === "weak_password") return "debil";
      return "error";
    }
    // La contraseña ya cambió: si cerrar las otras sesiones falla, no se le avisa como error.
    await auth.signOut({ scope: "others" }).catch(() => undefined);
    return "ok";
  } catch {
    return "error";
  }
}
