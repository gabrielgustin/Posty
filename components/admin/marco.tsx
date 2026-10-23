"use client";

import Link from "next/link";
import { cerrarSesionCompleta } from "@/lib/auth";
import { Icono } from "@/components/ui";

export function MarcoAdmin({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-linea bg-panel/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2">
          <Link href="/admin" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-8 w-auto" />
            <span className="whitespace-nowrap rounded-full bg-tinta px-2.5 py-1 text-xs font-bold text-fondo">Administración</span>
          </Link>
          <Link
            href="/admin/finanzas"
            className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave hover:bg-realce hover:text-tinta"
          >
            Finanzas
          </Link>
          <Link
            href="/admin/invitaciones"
            className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave hover:bg-realce hover:text-tinta"
          >
            Invitaciones
          </Link>
          <Link
            href="/admin/descuentos"
            className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave hover:bg-realce hover:text-tinta"
          >
            Descuentos
          </Link>
          <Link
            href="/admin/revendedores"
            className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave hover:bg-realce hover:text-tinta"
          >
            Revendedores
          </Link>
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
