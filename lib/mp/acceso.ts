import { createClient } from "@supabase/supabase-js";
import { mpDisponible } from "@/lib/mp/api";
import { hayClaveSecreta } from "@/lib/supabase/servidor";

export const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });

// Comprueba la sesión y que quien llama sea la persona dueña de la cuenta (la seguridad por fila solo deja ver
// las cuentas y membresías de esta persona). Devuelve la cuenta y el correo de la sesión, o la respuesta de error.
export async function dueno(request: Request, cuentaId: unknown, accion = "suscribirla") {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !clave || !hayClaveSecreta || !mpDisponible()) return { error: fallo(503, "El cobro todavía no está conectado.") };
  if (!token) return { error: fallo(401, "Ingresá a tu cuenta para continuar.") };
  if (typeof cuentaId !== "string" || !cuentaId) return { error: fallo(400, "Falta indicar la cuenta.") };

  const base = createClient(url, clave, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const usuario = await base.auth.getUser(token);
  if (usuario.error || !usuario.data.user) return { error: fallo(401, "Tu sesión venció. Volvé a ingresar.") };
  const [cuenta, rol] = await Promise.all([
    base.from("cuentas").select("id, plan, estado, perfil").eq("id", cuentaId).maybeSingle(),
    base.from("miembros").select("rol").eq("cuenta_id", cuentaId).eq("usuario_id", usuario.data.user.id).maybeSingle(),
  ]);
  if (cuenta.error || !cuenta.data) return { error: fallo(403, "Esa cuenta no es tuya.") };
  if (rol.data?.rol !== "dueno") return { error: fallo(403, `Solo quien creó la cuenta puede ${accion}.`) };
  return { cuenta: cuenta.data, email: usuario.data.user.email ?? "" };
}
