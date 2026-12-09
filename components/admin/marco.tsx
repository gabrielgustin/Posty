"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cerrarSesionCompleta } from "@/lib/auth";
import { Icono } from "@/components/ui";

// Pestañas de la consola; la abierta se resalta según la dirección actual (el detalle de un cliente cuenta como Clientes).
const PESTANAS = [
  { href: "/admin", nombre: "Clientes" },
  { href: "/admin/finanzas", nombre: "Finanzas" },
  { href: "/admin/invitaciones", nombre: "Invitaciones" },
  { href: "/admin/descuentos", nombre: "Descuentos" },
  { href: "/admin/revendedores", nombre: "Revendedores" },
];

export function MarcoAdmin({ children }: { children: React.ReactNode }) {
  const ruta = usePathname();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-linea bg-panel/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2">
          <Link href="/admin" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-8 w-auto" />
            {/* Solo indica dónde estás; la sección abierta se marca en las pestañas. */}
            <span className="whitespace-nowrap rounded-full border border-linea px-2.5 py-1 text-xs font-semibold text-suave">Administración</span>
          </Link>
          <nav aria-label="Secciones de la administración" className="flex flex-wrap items-center gap-1">
            {PESTANAS.map((p) => {
              const activa = p.href === "/admin" ? ruta === "/admin" || ruta.startsWith("/admin/clientes") : ruta.startsWith(p.href);
              return (
                <Link
                  key={p.href}
                  href={p.href}
                  aria-current={activa ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium transition ${
                    activa ? "bg-tinta text-fondo" : "text-suave hover:bg-realce hover:text-tinta"
                  }`}
                >
                  {p.nombre}
                </Link>
              );
            })}
          </nav>
          <span className="hidden flex-1 sm:block" />
          <button
            type="button"
            onClick={() => void cerrarSesionCompleta()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-linea px-3 text-sm font-medium hover:bg-realce"
          >
            <Icono nombre="salir" className="size-4" />
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 md:py-10">{children}</main>
    </div>
  );
}
