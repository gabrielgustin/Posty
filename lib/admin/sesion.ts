import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Sesión del dueño de Posty. HOY ES UNA DEMO: el usuario y la clave están fijos en el código
// y la firma usa un secreto de ejemplo si no hay uno configurado. Con servidor real esto
// pasa a ser el ingreso con mail y un rol de administrador (docs/ARQUITECTURA.md).
const COOKIE = "posty_admin";
const DURACION = 60 * 60 * 8;

export const ACCESO_ADMIN = { usuario: "gabriel", clave: "123", destino: "/admin" };

const firmar = (usuario: string) =>
  createHmac("sha256", process.env.POSTY_SECRETO_SESION ?? "posty-demo-sesion").update(usuario).digest("hex");

export async function abrirSesionAdmin() {
  (await cookies()).set(COOKIE, firmar(ACCESO_ADMIN.usuario), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION,
  });
}

export async function cerrarSesionAdmin() {
  (await cookies()).delete(COOKIE);
}

export async function haySesionAdmin() {
  const valor = (await cookies()).get(COOKIE)?.value;
  if (!valor) return false;
  const esperado = firmar(ACCESO_ADMIN.usuario);
  const a = Buffer.from(valor);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}
