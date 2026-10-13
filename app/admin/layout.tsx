import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MarcoAdmin } from "@/components/admin/marco";
import { ProveedorDatos } from "@/components/proveedor-datos";
import { haySesionAdmin } from "@/lib/admin/sesion";

export const metadata: Metadata = { title: "Administración · Posty", robots: { index: false } };

// Consola del dueño de Posty: todo lo que está debajo pide la sesión de administrador.
async function Guardia({ children }: { children: React.ReactNode }) {
  if (!(await haySesionAdmin())) redirect("/ingresar");
  return (
    <ProveedorDatos>
      <MarcoAdmin>{children}</MarcoAdmin>
    </ProveedorDatos>
  );
}

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <Guardia>{children}</Guardia>
    </Suspense>
  );
}
