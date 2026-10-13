"use server";

import { cerrarSesionAdmin } from "@/lib/admin/sesion";

export async function salirDeAdmin() {
  await cerrarSesionAdmin();
}
