"use client";

import { useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import { usePlataforma } from "@/components/plataforma";
import { EVENTO_RECORRIDO } from "@/components/recorrido/recorrido";
import { conNombre } from "@/lib/plataforma";
import { GUIAS, guiaPendiente } from "@/lib/recorrido";
import type { Estudio } from "@/lib/tipos";

// Guía de la pantalla abierta: tarjeta arriba de la sección con los pasos para usarla. Se abre sola hasta que la persona
// toca «Entendido» (y no si quien mira es la administración); después queda el botón «¿Cómo se usa esta pantalla?».
export function GuiaDePantalla({ estudio, seccion, automatico }: { estudio: Estudio; seccion: string; automatico: boolean }) {
  const { guardarEstudio } = useEstudio();
  const plataforma = usePlataforma();
  // Secciones abiertas o cerradas a mano en esta visita (pisan lo guardado).
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const guia = GUIAS[seccion];
  if (!guia) return null;

  const abierta = manual[seccion] ?? (automatico && guiaPendiente(estudio, seccion));
  const pasos = (estudio.revendedor && guia.pasosRevendedor) || guia.pasos;

  function cerrar() {
    setManual((m) => ({ ...m, [seccion]: false }));
    // Se anota solo para quien usa la cuenta: la administración mirando no la marca como vista.
    if (automatico && guiaPendiente(estudio, seccion)) {
      guardarEstudio({ ...estudio, guiasVistas: [...(estudio.guiasVistas ?? []), seccion] });
    }
  }

  if (!abierta) {
    return (
      <div className="-mt-2 mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setManual((m) => ({ ...m, [seccion]: true }))}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-suave underline-offset-4 hover:bg-realce hover:text-tinta hover:underline"
        >
          <span aria-hidden className="grid size-5 place-items-center rounded-full border border-current text-xs font-bold">
            ?
          </span>
          ¿Cómo se usa esta pantalla?
        </button>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="guia-titulo"
      className="mb-6 animate-[subir_.22s_ease-out] rounded-2xl border-2 border-coral/50 bg-panel p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-coral font-titulo text-base font-bold text-tinta">
          ?
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-coral-profundo">Cómo se usa esta pantalla</p>
          <h2 id="guia-titulo" className="mt-0.5 font-titulo text-lg font-bold tracking-tight">
            {conNombre(guia.titulo, plataforma)}
          </h2>
        </div>
      </div>
      <ol className="mt-4 flex flex-col gap-2.5">
        {pasos.map((paso, i) => (
          <li key={paso} className="flex gap-3 text-[15px] leading-relaxed">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-realce text-xs font-bold text-tinta">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">{conNombre(paso, plataforma)}</span>
          </li>
        ))}
      </ol>
      {guia.consejo && (
        <p className="mt-3 flex gap-2 rounded-xl bg-realce px-3 py-2 text-sm text-suave">
          <Icono nombre="comentario" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">{conNombre(guia.consejo, plataforma)}</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Boton variante="primario" onClick={cerrar} className="min-h-11">
          Entendido
        </Boton>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(EVENTO_RECORRIDO))}
          className="min-h-10 px-2 text-sm font-medium text-suave underline underline-offset-4 hover:text-tinta"
        >
          Ver el recorrido completo
        </button>
      </div>
    </section>
  );
}
