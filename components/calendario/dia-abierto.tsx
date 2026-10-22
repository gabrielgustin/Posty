"use client";

import { useEffect, useRef } from "react";
import { EtiquetaEstado, EtiquetaFormato, Icono } from "@/components/ui";
import { fechaLarga } from "@/lib/fechas";
import type { Pieza } from "@/lib/tipos";

// Todas las piezas de un día, cuando no entran en su casillero del calendario. Sube desde abajo en el celular y aparece
// al centro en pantallas grandes; Escape, tocar el fondo o la cruz la cierran.
export function DiaAbierto({ fecha, piezas, onAbrir, onCerrar }: { fecha: string; piezas: Pieza[]; onAbrir(id: string): void; onCerrar(): void }) {
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar.current();
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button type="button" aria-label="Cerrar" tabIndex={-1} onClick={onCerrar} className="absolute inset-0 animate-[aparecer_.2s_ease-out] bg-tinta/55 backdrop-blur-[2px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Piezas del ${fechaLarga(fecha)}`}
        className="relative flex max-h-[85dvh] w-full max-w-lg animate-[subir_.22s_ease-out] flex-col rounded-t-3xl bg-panel shadow-2xl sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-linea px-5 py-4">
          <div>
            <h2 className="font-titulo text-lg font-bold tracking-tight first-letter:uppercase">{fechaLarga(fecha)}</h2>
            <p className="mt-0.5 text-sm text-suave">{piezas.length} piezas para este día</p>
          </div>
          <button type="button" autoFocus onClick={onCerrar} aria-label="Cerrar" className="grid size-10 shrink-0 place-items-center rounded-xl text-suave hover:bg-realce hover:text-tinta">
            <Icono nombre="cerrar" className="size-5" />
          </button>
        </header>
        <ul className="flex flex-col gap-2 overflow-y-auto overscroll-contain p-4">
          {piezas.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onAbrir(p.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-linea bg-panel p-3 text-left transition hover:bg-realce"
              >
                <span className="w-11 shrink-0 text-center text-sm font-semibold tabular-nums">{p.hora}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.tema}</span>
                  <span className="mt-1 flex items-center gap-3">
                    <EtiquetaFormato formato={p.formato} />
                    <span className="truncate text-xs text-suave">{p.area}</span>
                  </span>
                </span>
                <span className="hidden sm:block">
                  <EtiquetaEstado estado={p.estado} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
