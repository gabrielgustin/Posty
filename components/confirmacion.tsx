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
  ocupado = false,
  error = "",
  onConfirmar,
  onCerrar,
}: {
  titulo: string;
  children: React.ReactNode;
  confirmar: string;
  cancelar?: string;
  icono?: string;
  ocupado?: boolean; // mientras se procesa: botones apagados y no se cierra con Escape ni tocando el fondo
  error?: string;
  onConfirmar(): void;
  onCerrar(): void;
}) {
  const id = useId();
  // El padre pasa funciones nuevas en cada render: se guarda la última para no reabrir el efecto (foco y desplazamiento).
  const cerrar = useRef(onCerrar);
  const ocupadoRef = useRef(ocupado);
  useEffect(() => {
    cerrar.current = onCerrar;
    ocupadoRef.current = ocupado;
  });

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && !ocupadoRef.current && cerrar.current();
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
        onClick={() => !ocupado && onCerrar()}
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
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-realce px-4 py-3 text-sm text-tinta">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton autoFocus disabled={ocupado} onClick={onCerrar} className="min-h-11 sm:min-w-28">
            {cancelar}
          </Boton>
          <Boton variante="primario" disabled={ocupado} onClick={onConfirmar} className="min-h-11">
            {ocupado ? "Un momento…" : confirmar}
          </Boton>
        </div>
      </div>
    </div>
  );
}

// Cuando el navegador no deja copiar solo: muestra el texto ya seleccionado para copiarlo a mano (en lugar de window.prompt).
export function CopiarAMano({ titulo, texto, onCerrar }: { titulo: string; texto: string; onCerrar(): void }) {
  return (
    <Confirmacion titulo={titulo} confirmar="Listo" cancelar="Cerrar" icono="check" onConfirmar={onCerrar} onCerrar={onCerrar}>
      <textarea
        readOnly
        rows={5}
        value={texto}
        aria-label={titulo}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full resize-none rounded-xl border border-linea bg-fondo p-3 text-[15px] text-tinta"
      />
    </Confirmacion>
  );
}
