"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEstudio } from "@/components/proveedor-datos";
import { LogoEstudio } from "@/components/piezas/base";
import { Icono } from "@/components/ui";
import type { Estudio } from "@/lib/tipos";

const SECCIONES = [
  { ruta: "calendario", nombre: "Calendario", icono: "calendario" },
  { ruta: "perfil", nombre: "Perfil", icono: "perfil" },
];

function Marca({ estudio, tamanio = 36 }: { estudio: Estudio; tamanio?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-[10px]"
      style={{ width: tamanio, height: tamanio, background: estudio.colores.primario, color: "#fff" }}
    >
      {estudio.logo.tipo === "imagen" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={estudio.logo.src} alt="" className="size-full object-contain p-1" />
      ) : (
        <LogoEstudio estudio={estudio} alto={tamanio * 0.56} color="#fff" soloSimbolo />
      )}
    </span>
  );
}

function SelectorEstudio({ estudio, seccion }: { estudio: Estudio; seccion: string }) {
  const { estudios } = useEstudio();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [abierto]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="flex w-full items-center gap-3 rounded-xl border border-linea bg-panel p-2 pr-3 text-left transition hover:bg-realce"
      >
        <Marca estudio={estudio} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{estudio.nombre}</span>
          <span className="block truncate text-xs text-suave">{estudio.bajada}</span>
        </span>
        <Icono nombre="abajo" className="size-4 text-suave" />
      </button>

      {abierto && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 min-w-60 rounded-xl border border-linea bg-panel p-1.5 shadow-xl shadow-black/10">
          <p className="px-2.5 pb-1 pt-1.5 text-xs text-suave">Cambiar de estudio</p>
          {estudios.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => {
                setAbierto(false);
                router.push(`/${e.slug}/${seccion}`);
              }}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-realce"
            >
              <Marca estudio={e} tamanio={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{e.nombre}</span>
                <span className="block truncate text-xs text-suave">{e.bajada}</span>
              </span>
              {e.id === estudio.id && <Icono nombre="check" className="size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BotonTema() {
  const [oscuro, setOscuro] = useState(false);

  useEffect(() => {
    setOscuro(document.documentElement.dataset.theme === "dark");
  }, []);

  function alternar() {
    const tema = oscuro ? "light" : "dark";
    document.documentElement.dataset.theme = tema;
    try {
      localStorage.setItem("foja:tema", tema);
    } catch {}
    setOscuro(!oscuro);
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={oscuro ? "Usar modo claro" : "Usar modo oscuro"}
      className="grid size-10 place-items-center rounded-xl text-suave transition hover:bg-realce hover:text-tinta"
    >
      <Icono nombre={oscuro ? "sol" : "luna"} />
    </button>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { listo, estudio, restaurar } = useEstudio();
  const seccion = usePathname().split("/")[2] ?? "calendario";

  // Mientras cargan los datos se dibuja la página vacía, sin desmontar la ruta.
  if (!listo) return <div className="min-h-dvh">{children}</div>;

  if (!estudio) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <h1 className="text-2xl font-semibold tracking-tight">No encontramos ese estudio</h1>
        <p className="mt-3 text-suave">Puede que el enlace esté mal escrito.</p>
        <Link href="/cambel/calendario" className="mt-6 text-sm font-medium underline underline-offset-4">
          Ir a la demo
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-dvh md:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-linea bg-panel p-4 md:flex">
        <div className="px-2 pb-5 pt-2">
          <p className="text-lg font-semibold tracking-tight">Foja</p>
          <p className="text-xs text-suave">Contenido para estudios jurídicos</p>
        </div>
        <SelectorEstudio estudio={estudio} seccion={seccion} />
        <nav className="mt-6 flex flex-col gap-1">
          {SECCIONES.map((s) => {
            const activa = s.ruta === seccion;
            return (
              <Link
                key={s.ruta}
                href={`/${estudio.slug}/${s.ruta}`}
                aria-current={activa ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  activa ? "bg-realce text-tinta" : "text-suave hover:bg-realce/60 hover:text-tinta"
                }`}
              >
                <Icono nombre={s.icono} />
                {s.nombre}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => restaurar()}
            className="rounded-lg px-2 py-1.5 text-xs text-suave hover:bg-realce hover:text-tinta"
          >
            Restaurar datos de ejemplo
          </button>
          <BotonTema />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-linea bg-fondo/90 px-4 py-2.5 backdrop-blur md:hidden">
        <div className="min-w-0 flex-1">
          <SelectorEstudio estudio={estudio} seccion={seccion} />
        </div>
        <BotonTema />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:px-10 md:pb-12 md:pt-10">
        {children}
        <footer className="mt-12 border-t border-linea pt-5 text-xs leading-relaxed text-suave">
          El contenido es orientativo y no reemplaza el asesoramiento legal. Demo con datos de ejemplo: nada se
          publica en redes.
        </footer>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linea bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {SECCIONES.map((s) => {
          const activa = s.ruta === seccion;
          return (
            <Link
              key={s.ruta}
              href={`/${estudio.slug}/${s.ruta}`}
              aria-current={activa ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                activa ? "text-tinta" : "text-suave"
              }`}
            >
              <Icono nombre={s.icono} />
              {s.nombre}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
