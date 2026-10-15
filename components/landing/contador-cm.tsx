"use client";

import { useEffect, useState } from "react";
import { Icono } from "@/components/ui";
import {
  formatoPesos,
  MARCAS_MAXIMAS,
  MARCAS_MINIMAS,
  PRECIO_REEL_POR_MARCA,
  precioCm,
} from "@/lib/precios";
import { BotonInicio } from "./base";

const INCLUYE = [
  "Una cuenta por cada marca que llevás",
  "Cada marca con su logo, sus colores y su voz",
  "Todas desde el mismo panel",
  "Calendario del mes armado",
  "Revisión y aprobación antes de publicar",
];

// Precio del plan Community Manager: contador de marcas y reel mensual opcional. El precio se actualiza al instante.
export function ContadorCm({ children }: { children?: React.ReactNode }) {
  const [marcas, setMarcas] = useState(MARCAS_MINIMAS);
  const [reel, setReel] = useState(false);

  // Next conserva la página al navegar: si la persona se va y vuelve a la landing, el contador
  // tiene que arrancar de nuevo en el mínimo y no en lo que había elegido antes.
  useEffect(
    () => () => {
      setMarcas(MARCAS_MINIMAS);
      setReel(false);
    },
    [],
  );
  const precio = precioCm(marcas, undefined, undefined, reel);
  const boton =
    "grid size-10 place-items-center rounded-full border border-linea bg-fondo text-lg font-bold transition hover:border-tinta disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <>
      <div className="mt-5 flex min-h-12 items-baseline gap-2">
        <span className="titulo text-4xl tracking-tight">{formatoPesos(precio)}</span>
        <span className="titulo text-xl text-coral-profundo">/ mes</span>
      </div>
      <p className="mt-3 inline-flex self-start rounded-full bg-[var(--sol)] px-3 py-1 text-xs font-semibold text-tinta">
        Primer mes gratis
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-linea p-3">
        <button
          type="button"
          aria-label="Una marca menos"
          disabled={marcas <= MARCAS_MINIMAS}
          onClick={() => setMarcas((m) => Math.max(MARCAS_MINIMAS, m - 1))}
          className={boton}
        >
          −
        </button>
        <p className="text-center" aria-live="polite">
          <span className="titulo text-2xl">{marcas}</span> <span className="text-sm text-suave">marcas</span>
        </p>
        <button
          type="button"
          aria-label="Una marca más"
          disabled={marcas >= MARCAS_MAXIMAS}
          onClick={() => setMarcas((m) => Math.min(MARCAS_MAXIMAS, m + 1))}
          className={boton}
        >
          +
        </button>
      </div>
      {children}

      <div className="mb-9 mt-6 rounded-2xl bg-[var(--sol)]/30 p-4">
        <ul className="flex flex-col gap-3 border-b border-tinta/15 pb-4 text-[15px] font-semibold">
          <li className="flex items-start gap-3">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center">
              <span className="size-4 rounded-[5px] bg-tinta" />
            </span>
            <span>
              3 publicaciones por semana <span className="font-normal text-suave">en cada marca</span>
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center">
              <span className="size-4 rounded-full border-2 border-tinta" />
            </span>
            <span>
              4 historias por semana <span className="font-normal text-suave">en cada marca</span>
            </span>
          </li>
        </ul>

        <button
          type="button"
          role="switch"
          aria-checked={reel}
          onClick={() => setReel((v) => !v)}
          className={`mt-4 flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
            reel ? "border-tinta bg-panel" : "border-tinta/25 bg-panel/60 hover:bg-panel"
          }`}
        >
          <span className="grid size-5 shrink-0 place-items-center">
            <Icono nombre="reel" className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-[15px]">
            <span className="block font-semibold">Sumar 1 reel por mes</span>
            <span className="block text-sm text-suave">
              + {formatoPesos(PRECIO_REEL_POR_MARCA)} por mes por cada marca
            </span>
          </span>
          <span
            aria-hidden
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${reel ? "bg-tinta" : "bg-tinta/25"}`}
          >
            <span
              className={`absolute top-0.5 size-5 rounded-full bg-fondo transition-all ${reel ? "left-[22px]" : "left-0.5"}`}
            />
          </span>
        </button>

        <ul className="mt-4 flex flex-col gap-2.5">
          {INCLUYE.map((texto) => (
            <li key={texto} className="flex items-start gap-3 text-[15px]">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-tinta text-fondo">
                <Icono nombre="check" className="size-3.5" />
              </span>
              {texto}
            </li>
          ))}
        </ul>
      </div>

      <BotonInicio plan="community-manager" marcas={marcas} reel={reel} variante="secundario" className="mt-auto w-full">
        Elegir Community Manager
      </BotonInicio>
    </>
  );
}
