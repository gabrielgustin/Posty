"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { abrirSesionAdmin, ACCESO_ADMIN } from "@/lib/admin/sesion";

// Acceso de demostración: una sola cuenta fija, sin base de datos ni sesión.
// Cuando haya usuarios reales, esto se reemplaza por el ingreso con mail (ver docs/ARQUITECTURA.md).
const ACCESO = { usuario: "cambel", clave: "123", destino: "/cambel/calendario" };

// Quien ingresó con su email y figura como administrador en la base recibe la sesión de /admin.
// El servidor no confía en lo que diga el navegador: pregunta a la base con la sesión de la persona.
export async function abrirAdminConSesion(token: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave || !token) return false;
  const cliente = createClient(url, clave, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data, error } = await cliente.from("administradores").select("usuario_id").limit(1);
  if (error || !data?.length) return false;
  await abrirSesionAdmin();
  return true;
}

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
