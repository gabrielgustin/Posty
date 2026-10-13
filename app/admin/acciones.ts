"use server";

import { redirect } from "next/navigation";
import { cerrarSesionAdmin } from "@/lib/admin/sesion";

export async function salirDeAdmin() {
  await cerrarSesionAdmin();
  redirect("/");
}
