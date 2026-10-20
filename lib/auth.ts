import { urlPublica } from "@/lib/sitio";
import { salirDeAdmin } from "@/app/admin/acciones";
import { hayBaseDeDatos, registroReal, supabase } from "@/lib/supabase/cliente";
import { armarEstudio, slugLibre, type DatosAlta } from "@/lib/alta";
import { aPerfil, repositorioSupabase } from "@/lib/datos/supabase";
import { esDireccionEnUso, normalizarCodigo } from "@/lib/invitaciones";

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

export function guardarAltaPendiente(datos: DatosAlta, invitacion = "") {
  try {
    const { clave, ...sinClave } = datos;
    void clave;
    localStorage.setItem(PENDIENTE, JSON.stringify({ ...sinClave, invitacion: normalizarCodigo(invitacion) }));
  } catch {}
}

export function leerAltaPendiente(): (Omit<DatosAlta, "clave"> & { invitacion?: string }) | null {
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

// Crea la cuenta en la base a nombre de la persona ingresada, con el código de invitación (la base
// decide plan, marcas y reel). Solo reintenta con un sufijo si la dirección ya está en uso; cualquier
// otro error (por ejemplo, de la invitación) se propaga con su mensaje.
export async function crearCuentaEnBase(datos: DatosAlta, invitacion = ""): Promise<string> {
  const existentes = (await repositorioSupabase.listarEstudios()).map((e) => e.slug);
  const base = slugLibre(datos.nombre, existentes);
  let ultimo: unknown;
  for (let n = 0; n < 5; n++) {
    const slug = n === 0 ? base : `${base}-${n + 1}`;
    const estudio = armarEstudio(datos, slug);
    const { error } = await supabase().rpc("crear_cuenta", {
      p_slug: slug,
      p_plan: estudio.plan,
      p_perfil: aPerfil(estudio),
      p_invitacion: normalizarCodigo(invitacion) || null,
    });
    if (!error) return slug;
    ultimo = new Error(error.message);
    if (!esDireccionEnUso(ultimo)) throw ultimo;
  }
  throw ultimo;
}

// Si había un alta esperando la confirmación del email, la completa con la sesión recién abierta.
export async function completarAltaPendiente(): Promise<string | null> {
  const pendiente = leerAltaPendiente();
  if (!pendiente) return null;
  const { invitacion, ...datos } = pendiente;
  const slug = await crearCuentaEnBase({ ...datos, clave: "" }, invitacion ?? "");
  borrarAltaPendiente();
  return slug;
}

// Alta a medias: la persona ya se había registrado (signUp) pero la cuenta falló. Con la misma
// contraseña entra y, si todavía no tiene cuenta, la crea con la invitación.
export async function retomarAlta(datos: DatosAlta, invitacion: string): Promise<string | null> {
  const sesion = await iniciarSesionConEmail(datos.email, datos.clave);
  if (!sesion) return null;
  if ((await cuentaDeLaSesion()) !== null) return null;
  return crearCuentaEnBase(datos, invitacion);
}
