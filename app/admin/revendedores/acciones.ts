"use server";

import { revalidatePath } from "next/cache";
import { armarEstudio, DATOS_VACIOS, slugLibre } from "@/lib/alta";
import { haySesionAdmin } from "@/lib/admin/sesion";
import { REVENDEDORES } from "@/lib/plataforma";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";
import { RUBROS, type Plan } from "@/lib/tipos";

// Marca blanca: las cuentas de un revendedor se dan de alta solo desde acá, sin mails (el usuario queda
// confirmado) y la clave la cambia la administración. Todo con la clave secreta y solo con sesión de /admin.

// `campo`: el dato que está mal, para marcarlo en el formulario sin borrar lo que ya se escribió.
export type CampoRevendedor = "revendedor" | "plan" | "nombre" | "rubro" | "email" | "clave";
export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string; campo?: CampoRevendedor } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLAVE_MINIMA = 8;

async function permitido(): Promise<string | null> {
  if (!(await haySesionAdmin())) return "Tu sesión de administración venció. Volvé a ingresar.";
  if (!hayClaveSecreta) return "Falta configurar SUPABASE_SECRET_KEY en el servidor.";
  return null;
}

export async function crearCuentaRevendedor(_anterior: Resultado, datos: FormData): Promise<Resultado> {
  const error = await permitido();
  if (error) return { ok: false, error };

  const revendedor = String(datos.get("revendedor") ?? "");
  const plan = String(datos.get("plan") ?? "") as Plan;
  const nombre = String(datos.get("nombre") ?? "").trim().slice(0, 80);
  const rubro = String(datos.get("rubro") ?? "").trim().slice(0, 80);
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  const clave = String(datos.get("clave") ?? "");

  if (!REVENDEDORES.includes(revendedor as (typeof REVENDEDORES)[number])) return { ok: false, error: "Elegí un revendedor.", campo: "revendedor" };
  if (plan !== "inicial" && plan !== "avanzado") return { ok: false, error: "Elegí un plan.", campo: "plan" };
  if (!nombre) return { ok: false, error: "Escribí el nombre de la marca.", campo: "nombre" };
  if (!(RUBROS as readonly string[]).includes(rubro)) return { ok: false, error: "Elegí un rubro de la lista.", campo: "rubro" };
  if (!EMAIL.test(email)) return { ok: false, error: "El email no es válido. Revisá que tenga @ y un dominio (por ejemplo, nombre@gmail.com).", campo: "email" };
  if (clave.length < CLAVE_MINIMA)
    return { ok: false, error: `La contraseña tiene que tener al menos ${CLAVE_MINIMA} caracteres.`, campo: "clave" };

  const admin = supabaseServidor();
  const existentes = await admin.from("cuentas").select("id");
  if (existentes.error) return { ok: false, error: "No pudimos leer las cuentas. Probá de nuevo." };
  const slug = slugLibre(nombre, existentes.data.map((c) => c.id as string));

  // Usuario ya confirmado: Supabase no manda ningún mail.
  const usuario = await admin.auth.admin.createUser({ email, password: clave, email_confirm: true });
  if (usuario.error || !usuario.data.user) {
    const repetido = /already|registered|exists/i.test(usuario.error?.message ?? "");
    return repetido
      ? { ok: false, error: "Ya hay un usuario con ese email. Usá otro.", campo: "email" }
      : { ok: false, error: "No pudimos crear el usuario. Probá de nuevo." };
  }
  const usuarioId = usuario.data.user.id;

  // La cuenta nace activa (sin prueba ni cobro de Posty): el revendedor les cobra a sus clientes.
  // El email de ingreso no se copia al contacto público de la marca.
  const perfil: Record<string, unknown> = { ...armarEstudio({ ...DATOS_VACIOS, plan, planMarca: plan, nombre, rubro }, slug), revendedor };
  for (const k of ["id", "slug", "plan", "estado", "pruebaHasta"]) delete perfil[k];
  // Sin logo ni foto predeterminados: queda vacío hasta que el cliente del revendedor cargue el suyo.
  perfil.logo = { tipo: "imagen", src: "" };
  const cuenta = await admin.from("cuentas").insert({ id: slug, slug, plan, estado: "activa", perfil });
  const miembro = cuenta.error
    ? cuenta
    : await admin.from("miembros").insert({ cuenta_id: slug, usuario_id: usuarioId, rol: "dueno" });
  if (cuenta.error || miembro.error) {
    // Sin cuenta no queda un usuario suelto.
    if (!cuenta.error) await admin.from("cuentas").delete().eq("id", slug);
    await admin.auth.admin.deleteUser(usuarioId);
    return { ok: false, error: "No pudimos crear la cuenta. Probá de nuevo." };
  }

  revalidatePath("/admin/revendedores");
  return { ok: true, mensaje: `Cuenta creada: /${slug}. Pasale el email y la contraseña a tu cliente.` };
}

export async function cambiarClaveRevendedor(_anterior: Resultado, datos: FormData): Promise<Resultado> {
  const error = await permitido();
  if (error) return { ok: false, error };

  const cuentaId = String(datos.get("cuenta") ?? "");
  const clave = String(datos.get("clave") ?? "");
  if (clave.length < CLAVE_MINIMA) return { ok: false, error: `La contraseña tiene que tener al menos ${CLAVE_MINIMA} caracteres.` };

  const admin = supabaseServidor();
  // Solo cuentas de revendedor: las de Posty cambian su clave por mail o desde su perfil.
  const cuenta = await admin.from("cuentas").select("id").eq("id", cuentaId).not("perfil->>revendedor", "is", null).maybeSingle();
  if (cuenta.error || !cuenta.data) return { ok: false, error: "No encontramos esa cuenta." };
  const duenos = await admin.from("miembros").select("usuario_id").eq("cuenta_id", cuentaId).eq("rol", "dueno");
  if (duenos.error || !duenos.data.length) return { ok: false, error: "La cuenta no tiene un usuario dueño." };

  for (const d of duenos.data) {
    const r = await admin.auth.admin.updateUserById(d.usuario_id as string, { password: clave });
    if (r.error) return { ok: false, error: "No pudimos cambiar la contraseña. Probá de nuevo." };
  }
  return { ok: true, mensaje: "Contraseña cambiada. Pasásela a tu cliente." };
}
