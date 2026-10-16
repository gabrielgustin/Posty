"use client";

import { Icono } from "@/components/ui";

// Panel de avance de un trabajo largo de la IA: qué está haciendo, cuánto lleva y cuánto hace que
// empezó, para calmar la espera y para que se note si algo se trabó.

export interface Paso {
  texto: string;
  estado: "hecho" | "activo" | "espera";
}

// Porcentaje a partir de lo que la IA lleva escrito (aproximado) sobre lo que se espera que escriba.
// Antes de que empiece a escribir sube despacio, para que se vea que algo pasa; nunca llega a 100 solo.
export function porcentajeDe(tokens: number, estimado: number, segundos: number) {
  if (tokens <= 0) return Math.min(9, 2 + Math.round(segundos * 0.7));
  return Math.min(96, 10 + Math.round(86 * Math.min(1, tokens / Math.max(1, estimado))));
}

export function PanelProgreso({
  titulo,
  pasos,
  porcentaje,
  segundos,
  compacto = false,
}: {
  titulo: string;
  pasos?: Paso[];
  porcentaje: number;
  segundos: number;
  compacto?: boolean;
}) {
  const lento = segundos >= 40;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-linea bg-panel ${compacto ? "p-3.5" : "p-5"}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-sm font-semibold">{titulo}</p>
        <p className="shrink-0 text-sm font-semibold tabular-nums">{porcentaje} %</p>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-realce"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
      >
        <div className="h-full rounded-full bg-coral transition-[width] duration-500 ease-out" style={{ width: `${porcentaje}%` }} />
      </div>

      {pasos && (
        <ul className="mt-3.5 space-y-2">
          {pasos.map((p) => (
            <li key={p.texto} className="flex items-center gap-2.5 text-sm">
              {p.estado === "hecho" ? (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                  <Icono nombre="check" className="size-3" />
                </span>
              ) : p.estado === "activo" ? (
                <span className="grid size-5 shrink-0 place-items-center">
                  <span className="size-2.5 animate-pulse rounded-full bg-coral" />
                </span>
              ) : (
                <span className="grid size-5 shrink-0 place-items-center">
                  <span className="size-2 rounded-full bg-linea" />
                </span>
              )}
              <span className={p.estado === "espera" ? "text-suave" : p.estado === "activo" ? "font-medium" : ""}>{p.texto}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-xs text-suave">
        {lento
          ? `Hace ${segundos} s que trabaja. Está tardando más de lo normal, pero sigue en marcha: no cierres esta ventana.`
          : `Llevamos ${segundos} s. Suele tardar menos de un minuto.`}
      </p>
    </div>
  );
}
