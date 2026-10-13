import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Sesión de la consola de administración. La cookie la entrega el servidor solo después de
// comprobar con la base que la persona ingresada figura como administradora (app/ingresar/actions.ts).
// La firma usa POSTY_SECRETO_SESION. En producción es obligatoria: sin ella no se abre ninguna sesión.
const COOKIE = "posty_admin";
const DURACION = 60 * 60 * 8;
const MARCA = "administrador";

function secreto() {
  const valor = process.env.POSTY_SECRETO_SESION;
  if (valor && valor.length >= 16) return valor;
  // Solo para desarrollo local.
  return process.env.NODE_ENV === "production" ? null : "posty-desarrollo-local";
}

function firmar() {
  const clave = secreto();
  return clave ? createHmac("sha256", clave).update(MARCA).digest("hex") : null;
}

export const sesionAdminConfigurada = () => secreto() !== null;

export async function abrirSesionAdmin(): Promise<boolean> {
  const firma = firmar();
  if (!firma) return false;
  (await cookies()).set(COOKIE, firma, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION,
  });
  return true;
}

export async function cerrarSesionAdmin() {
  (await cookies()).delete(COOKIE);
}

export async function haySesionAdmin() {
  const esperado = firmar();
  const valor = (await cookies()).get(COOKIE)?.value;
  if (!esperado || !valor) return false;
  const a = Buffer.from(valor);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}
