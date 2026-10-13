"use server";

import { redirect } from "next/navigation";
import { abrirSesionAdmin, ACCESO_ADMIN } from "@/lib/admin/sesion";

// Acceso de demostración: una sola cuenta fija, sin base de datos ni sesión.
// Cuando haya usuarios reales, esto se reemplaza por el ingreso con mail (ver docs/ARQUITECTURA.md).
const ACCESO = { usuario: "cambel", clave: "123", destino: "/cambel/calendario" };

export type EstadoIngreso = { error: string; usuario: string } | null;

export async function ingresar(_anterior: EstadoIngreso, datos: FormData): Promise<EstadoIngreso> {
  const escrito = String(datos.get("usuario") ?? "").trim();
  const usuario = escrito.toLowerCase();
  const clave = String(datos.get("clave") ?? "");

  // El dueño de Posty entra a la consola de administración.
  if (usuario === ACCESO_ADMIN.usuario && clave === ACCESO_ADMIN.clave) {
    await abrirSesionAdmin();
    redirect(ACCESO_ADMIN.destino);
  }

  if (usuario !== ACCESO.usuario || clave !== ACCESO.clave) {
    return { error: "El usuario o la contraseña no coinciden. Probá de nuevo.", usuario: escrito };
  }
  redirect(ACCESO.destino);
}
