"use client";

import { useEffect, useId, useRef } from "react";
import { Boton, Icono } from "@/components/ui";

// Ventana de confirmación con el estilo de Posty, en lugar del cartel del navegador (window.confirm).
// En el celular sube desde abajo; en pantallas grandes aparece al centro. Escape, tocar el fondo o "Cancelar" la cierran,
// el foco entra por el botón seguro (Cancelar) y vuelve a donde estaba al cerrar.
export function Confirmacion({
  titulo,
  children,
  confirmar,
  cancelar = "Cancelar",
  icono = "pausa",
  onConfirmar,
  onCerrar,
}: {
  titulo: string;
  children: React.ReactNode;
  confirmar: string;
  cancelar?: string;
  icono?: string;
  onConfirmar(): void;
  onCerrar(): void;
}) {
  const id = useId();
  // El padre pasa funciones nuevas en cada render: se guarda la última para no reabrir el efecto (foco y desplazamiento).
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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button
        type="button"
        aria-label={cancelar}
        tabIndex={-1}
        onClick={onCerrar}
        className="absolute inset-0 animate-[aparecer_.2s_ease-out] bg-tinta/55 backdrop-blur-[2px]"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-texto`}
        className="relative w-full max-w-md animate-[subir_.22s_ease-out] rounded-t-3xl bg-panel p-6 shadow-2xl sm:rounded-3xl sm:p-7"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-realce text-coral-profundo">
          <Icono nombre={icono} className="size-6" />
        </span>
        <h2 id={`${id}-titulo`} className="mt-4 font-titulo text-xl font-bold tracking-tight">
          {titulo}
        </h2>
        <div id={`${id}-texto`} className="mt-2 text-[15px] leading-relaxed text-suave">
          {children}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton autoFocus onClick={onCerrar} className="min-h-11 sm:min-w-28">
            {cancelar}
          </Boton>
          <Boton variante="primario" onClick={onConfirmar} className="min-h-11">
            {confirmar}
          </Boton>
        </div>
      </div>
    </div>
  );
}
