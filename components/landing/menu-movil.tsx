"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BotonInicio } from "./base";
import { NOMBRE } from "./contenido";

// Menú del celular: botón de tres rayas que abre un panel tinta a pantalla completa con el logo para fondo oscuro.
// Se cierra con la X, con Escape o al tocar un enlace; mientras está abierto, la página no se desplaza.
export function MenuMovil({ secciones }: { secciones: { ancla: string; nombre: string }[] }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("keydown", tecla);
    const disparador = boton.current;
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", tecla);
      disparador?.focus();
    };
  }, [abierto]);

  const cerrar = () => setAbierto(false);

  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-label="Abrir el menú"
        aria-expanded={abierto}
        aria-controls="menu-movil"
        onClick={() => setAbierto(true)}
        className="grid size-11 shrink-0 place-items-center rounded-full text-tinta hover:bg-realce md:hidden"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {abierto &&
        createPortal(
          <div
            id="menu-movil"
            role="dialog"
            aria-modal="true"
            aria-label="Menú"
            // Lleva la clase .landing para usar sus colores (va fuera de la página, en un portal); el fondo tinta va
            // en línea porque .landing pinta su propio fondo crema.
            className="landing menu-movil fixed inset-0 z-[70] flex flex-col overflow-y-auto px-5 pb-8 pt-4 md:hidden"
            style={{ background: "#1f3a34", color: "#fff6ec" }}
          >
            <div className="flex min-h-14 items-center justify-between gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marca/logo/posty-logo-horizontal-fondo-oscuro.svg" alt={NOMBRE} width={128} height={40} className="h-9 w-auto" />
              <button
                ref={cerrarRef}
                type="button"
                aria-label="Cerrar el menú"
                onClick={cerrar}
                className="grid size-11 place-items-center rounded-full text-fondo hover:bg-white/10"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <nav aria-label="Secciones" className="mt-8 flex flex-col">
              {secciones.map((s) => (
                <a
                  key={s.ancla}
                  href={s.ancla}
                  onClick={cerrar}
                  className="flex min-h-14 items-center border-b border-white/15 font-[Poppins,system-ui,sans-serif] text-2xl font-semibold tracking-tight"
                >
                  {s.nombre}
                </a>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3 pt-10">
              <BotonInicio estilo="coral" className="w-full">
                Probar gratis
              </BotonInicio>
              <Link
                href="/ingresar"
                className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-fondo/70 font-[Poppins,system-ui,sans-serif] text-[17px] font-semibold"
              >
                Iniciar sesión
              </Link>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
