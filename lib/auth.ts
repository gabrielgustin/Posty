import { urlPublica } from "@/lib/sitio";
import { salirDeAdmin } from "@/app/admin/acciones";
import { hayBaseDeDatos, registroReal, supabase } from "@/lib/supabase/cliente";
import { armarEstudio, slugLibre, type DatosAlta } from "@/lib/alta";
import { repositorioSupabase } from "@/lib/datos/supabase";

// Ingreso y registro con Supabase (email y contraseña). Si la base no está configurada, nada
// de esto corre y la app sigue con las cuentas de demostración.
export { hayBaseDeDatos, registroReal };

export async function iniciarSesionConEmail(email: string, clave: string) {
  const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: clave });
  if (error) return null;
  return data.session;
}

// Recuperar la contraseña: manda un enlace al email que lleva a /ingresar/nueva-clave. Devuelve
// siempre lo mismo exista o no el email, para no revelar quién tiene cuenta; solo falla si no hay base
// o si Supabase frena los pedidos repetidos.
export async function pedirRecuperacion(email: string): Promise<"enviado" | "demasiados" | "error"> {
  const { error } = await supabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: urlPublica("/ingresar/nueva-clave"),
  });
  if (!error) return "enviado";
  if (error.status === 429) return "demasiados";
  // Cualquier otro rechazo (por ejemplo, un email inexistente) se muestra como enviado.
  return error.status && error.status >= 500 ? "error" : "enviado";
}

// Avisa cuando el enlace del email abrió una sesión de recuperación. El cliente de Supabase lee el
// enlace solo al cargar la página; si ya lo hizo, la sesión está disponible y se avisa igual.
export function alAbrirseRecuperacion(aviso: () => void): () => void {
  const { data } = supabase().auth.onAuthStateChange((evento) => {
    if (evento === "PASSWORD_RECOVERY") aviso();
  });
  return () => data.subscription.unsubscribe();
}

export async function haySesion(): Promise<boolean> {
  const { data } = await supabase().auth.getSession();
  return Boolean(data.session);
}

export async function cambiarClave(clave: string): Promise<boolean> {
  const { error } = await supabase().auth.updateUser({ password: clave });
  return !error;
}

export async function cerrarSesion() {
  if (hayBaseDeDatos) await supabase().auth.signOut();
}

// Cierra todo: la sesión de la base y la de administración. Termina con una carga completa de
// la portada para que no quede en pantalla nada de la cuenta anterior.
export async function cerrarSesionCompleta() {
  try {
    await cerrarSesion();
  } catch {}
  try {
    await salirDeAdmin();
  } catch {}
  // Carga completa a propósito: así no queda en memoria nada de la sesión anterior.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/";
}

// Primera cuenta (slug) a la que pertenece la persona ingresada.
export async function cuentaDeLaSesion(): Promise<string | null> {
  const { data } = await supabase().from("miembros").select("cuenta_id").limit(1);
  return data?.[0]?.cuenta_id ?? null;
}

export async function esAdministrador(): Promise<boolean> {
  const { data } = await supabase().from("administradores").select("usuario_id").limit(1);
  return (data?.length ?? 0) > 0;
}

export async function tokenDeSesion(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

// Registro: devuelve si quedó con sesión (confirmación de email apagada) o si falta confirmar.
export async function registrarse(
  email: string,
  clave: string,
): Promise<{ estado: "con-sesion" | "confirmar-email" | "ya-existe" | "error" }> {
  const { data, error } = await supabase().auth.signUp({ email: email.trim().toLowerCase(), password: clave });
  if (error) return { estado: "error" };
  // Supabase no avisa si el email ya existe: devuelve un usuario sin identidades.
  if (data.user && data.user.identities?.length === 0) return { estado: "ya-existe" };
  return { estado: data.session ? "con-sesion" : "confirmar-email" };
}

// Alta que quedó a medias porque falta confirmar el email: se guarda y se completa al ingresar.
const PENDIENTE = "posty:v1:alta-pendiente";

export function guardarAltaPendiente(datos: DatosAlta) {
  try {
    const { clave, ...sinClave } = datos;
    void clave;
    localStorage.setItem(PENDIENTE, JSON.stringify(sinClave));
  } catch {}
}

export function leerAltaPendiente(): Omit<DatosAlta, "clave"> | null {
  try {
    const crudo = localStorage.getItem(PENDIENTE);
    return crudo ? JSON.parse(crudo) : null;
  } catch {
    return null;
  }
}

export function borrarAltaPendiente() {
  try {
    localStorage.removeItem(PENDIENTE);
  } catch {}
}

// Crea la cuenta en la base a nombre de la persona ingresada. Si la dirección ya la tiene otra
// marca (que esta persona no puede ver), prueba con un sufijo.
export async function crearCuentaEnBase(datos: DatosAlta): Promise<string> {
  const existentes = (await repositorioSupabase.listarEstudios()).map((e) => e.slug);
  const base = slugLibre(datos.nombre, existentes);
  let ultimo: unknown;
  for (let n = 0; n < 5; n++) {
    const slug = n === 0 ? base : `${base}-${n + 1}`;
    try {
      await repositorioSupabase.guardarEstudio(armarEstudio(datos, slug));
      return slug;
    } catch (error) {
      ultimo = error;
    }
  }
  throw ultimo;
}

// Si había un alta esperando la confirmación del email, la completa con la sesión recién abierta.
export async function completarAltaPendiente(): Promise<string | null> {
  const pendiente = leerAltaPendiente();
  if (!pendiente) return null;
  const slug = await crearCuentaEnBase({ ...pendiente, clave: "" });
  borrarAltaPendiente();
  return slug;
}
