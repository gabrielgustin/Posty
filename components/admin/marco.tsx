"use client";

import Link from "next/link";
import { salirDeAdmin } from "@/app/admin/acciones";
import { Icono } from "@/components/ui";

export function MarcoAdmin({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-linea bg-panel/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
          <Link href="/admin" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-8 w-auto" />
            <span className="rounded-full bg-tinta px-2.5 py-1 text-xs font-bold text-fondo">Administración</span>
          </Link>
          <span className="flex-1" />
          <Link
            href="/alta"
            className="hidden min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave hover:bg-realce hover:text-tinta sm:inline-flex"
          >
            Alta de un cliente
          </Link>
          <form action={salirDeAdmin}>
            <button
              type="submit"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-linea px-3 text-sm font-medium hover:bg-realce"
            >
              <Icono nombre="salir" className="size-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 md:py-10">{children}</main>
    </div>
  );
}
