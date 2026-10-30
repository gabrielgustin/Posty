"use client";

import { useEffect, useRef } from "react";
import { Icono } from "@/components/ui";

// Marco común de los tres pasos de "Completar el mes": Tu mes → Propuesta → Piezas.
// En el celular ocupa la pantalla entera; en pantallas grandes es una tarjeta centrada.

const PASOS = ["Tu mes", "Propuesta", "Piezas"];

export function VentanaDelMes({
  paso,
  titulo,
  descripcion,
  ancha,
  onCerrar,
  onEscape,
  etiquetaCerrar = "Cerrar",
  pie,
  children,
}: {
  paso: 1 | 2 | 3;
  titulo: string;
  descripcion?: React.ReactNode;
  ancha?: boolean;
  onCerrar(): void;
  // Por defecto, Escape cierra; un paso puede usarlo antes para otra cosa (cerrar un editor).
  onEscape?(): boolean;
  etiquetaCerrar?: string;
  pie?: React.ReactNode;
  children: React.ReactNode;
}) {
  const cerrar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (onEscape?.()) return;
      onCerrar();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [onCerrar, onEscape]);

  // Mientras está abierta, la página de atrás no se desplaza; y el foco entra a la ventana.
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrar.current?.focus();
    return () => {
      document.body.style.overflow = anterior;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <button
        type="button"
        aria-label={etiquetaCerrar}
        tabIndex={-1}
        onClick={onCerrar}
        className="absolute inset-0 bg-tinta/55 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ventana-mes"
        className={`relative flex h-[100dvh] w-full flex-col overflow-hidden bg-panel shadow-2xl sm:h-[min(97dvh,1100px)] sm:rounded-3xl ${
          ancha ? "sm:max-w-[1400px]" : "sm:max-w-6xl"
        }`}
      >
        <header className="border-b border-linea px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-center justify-between gap-4">
            <ol className="flex min-w-0 items-center gap-1.5 text-xs font-semibold" aria-label={`Paso ${paso} de 3`}>
              {PASOS.map((nombre, i) => {
                const n = i + 1;
                const estado = n < paso ? "hecho" : n === paso ? "actual" : "falta";
                return (
                  <li key={nombre} className="flex items-center gap-1.5" aria-current={estado === "actual" ? "step" : undefined}>
                    {i > 0 && <span className={`h-px w-4 sm:w-8 ${n <= paso ? "bg-tinta/40" : "bg-linea"}`} />}
                    <span
                      className={`grid size-5 shrink-0 place-items-center rounded-full text-xs ${
                        estado === "falta" ? "border border-linea text-suave" : "bg-tinta text-fondo"
                      }`}
                    >
                      {estado === "hecho" ? <Icono nombre="check" className="size-3" /> : n}
                    </span>
                    <span className={`${estado === "actual" ? "text-tinta" : "text-suave"} ${estado === "actual" ? "" : "max-sm:hidden"}`}>
                      {nombre}
                    </span>
                  </li>
                );
              })}
            </ol>
            <button
              ref={cerrar}
              type="button"
              onClick={onCerrar}
              aria-label={etiquetaCerrar}
              title={etiquetaCerrar}
              className="grid size-10 shrink-0 place-items-center rounded-xl text-suave hover:bg-realce hover:text-tinta"
            >
              <Icono nombre="cerrar" className="size-5" />
            </button>
          </div>
          <h2 id="titulo-ventana-mes" className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
            {titulo}
          </h2>
          {descripcion && <div className="mt-1 text-sm text-suave">{descripcion}</div>}
        </header>

        {children}

        {pie && (
          <footer className="flex flex-col-reverse gap-2 border-t border-linea bg-panel px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-4">
            {pie}
          </footer>
        )}
      </div>
    </div>
  );
}
