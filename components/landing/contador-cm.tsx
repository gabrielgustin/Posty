"use client";

import { useEffect, useState } from "react";
import { Icono } from "@/components/ui";
import {
  formatoPesos,
  MARCAS_BASE,
  MARCAS_MAXIMAS,
  MARCAS_MINIMAS,
  POR_MARCA_EXTRA,
  PRECIO_POR_MARCA,
  precioCm,
} from "@/lib/precios";
import { BotonInicio } from "./base";

// Precio del plan Community Manager con un contador de marcas: el precio se actualiza al instante.
export function ContadorCm({ children }: { children?: React.ReactNode }) {
  const [marcas, setMarcas] = useState(MARCAS_MINIMAS);

  // Next conserva la página al navegar: si la persona se va y vuelve a la landing, el contador
  // tiene que arrancar de nuevo en el mínimo y no en la cantidad que había elegido antes.
  useEffect(() => () => setMarcas(MARCAS_MINIMAS), []);
  const precio = precioCm(marcas);
  const boton =
    "grid size-10 place-items-center rounded-full border border-linea bg-fondo text-lg font-bold transition hover:border-tinta disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <>
      <div className="mt-5 flex min-h-12 items-baseline gap-2">
        <span className="titulo text-4xl tracking-tight">{formatoPesos(precio)}</span>
        <span className="text-sm text-suave">por mes</span>
      </div>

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
          <span className="titulo text-2xl">{marcas}</span>{" "}
          <span className="text-sm text-suave">marcas</span>
          <span className="block text-xs text-suave">{marcas <= MARCAS_BASE ? `${formatoPesos(PRECIO_POR_MARCA)} por marca` : `${MARCAS_BASE} × ${formatoPesos(PRECIO_POR_MARCA)} + ${marcas - MARCAS_BASE} × ${formatoPesos(POR_MARCA_EXTRA)}`}</span>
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
      <p className="mt-3 flex items-start gap-2 text-[13px] leading-relaxed text-suave">
        <Icono nombre="check" className="mt-0.5 size-4 shrink-0" />
        Hasta {MARCAS_BASE} marcas, {formatoPesos(PRECIO_POR_MARCA)} cada una. Desde la {MARCAS_BASE + 1}ª, {formatoPesos(POR_MARCA_EXTRA)} más por marca. Máximo {MARCAS_MAXIMAS}.
      </p>

      {children}

      <BotonInicio plan="community-manager" marcas={marcas} variante="secundario" className="mt-auto w-full">
        Elegir Community Manager
      </BotonInicio>
    </>
  );
}
