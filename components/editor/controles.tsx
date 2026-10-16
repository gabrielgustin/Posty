"use client";

import { useId, useState } from "react";
import { CAMPO } from "@/components/ui";

// Piezas chicas del editor de diseño. Todas con etiqueta visible, foco visible y manejo por teclado.

const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinta";

export function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-linea py-5 first:border-t-0 first:pt-0">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {ayuda && <p className="mt-1 text-xs text-suave">{ayuda}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

// Campo de texto (o párrafo) que confirma cada tecla en el diseño, salvo que quede vacío: ahí avisa y espera.
// `version` sube cuando el texto cambia desde afuera (deshacer, rehacer, volver a la original).
export function CampoTexto({
  etiqueta,
  valor,
  version,
  maximo,
  largo = false,
  ayuda,
  alCambiar,
}: {
  etiqueta: string;
  valor: string;
  version: number;
  maximo: number;
  largo?: boolean;
  ayuda?: string;
  alCambiar(texto: string): void;
}) {
  const id = useId();
  const [borrador, setBorrador] = useState<string | null>(null);
  const [visto, setVisto] = useState(version);
  if (visto !== version) {
    setVisto(version);
    setBorrador(null);
  }
  const mostrado = borrador ?? valor;
  const vacio = !mostrado.trim();
  const Campo = largo ? "textarea" : "input";
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-3 text-xs text-suave">
        <span>{etiqueta}</span>
        <span aria-hidden className="tabular-nums">
          {mostrado.length}/{maximo}
        </span>
      </label>
      <Campo
        id={id}
        className={`${CAMPO} ${largo ? "min-h-20 resize-y" : ""}`}
        value={mostrado}
        maxLength={maximo}
        aria-invalid={vacio}
        aria-describedby={vacio ? `${id}-vacio` : ayuda ? `${id}-ayuda` : undefined}
        onChange={(e) => {
          setBorrador(e.target.value);
          if (e.target.value.trim()) alCambiar(e.target.value);
        }}
        onBlur={() => setBorrador(null)}
      />
      {vacio ? (
        <p id={`${id}-vacio`} className="mt-1 text-xs text-red-700 dark:text-red-300">
          Este texto no puede quedar vacío.
        </p>
      ) : (
        ayuda && (
          <p id={`${id}-ayuda`} className="mt-1 text-xs text-suave">
            {ayuda}
          </p>
        )
      )}
    </div>
  );
}

// Elegir una opción entre pocas (arriba / centro / abajo). Es un grupo de botones con estado.
export function Opciones<T extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
}: {
  etiqueta: string;
  opciones: { valor: T; nombre: string }[];
  valor: T;
  alElegir(v: T): void;
}) {
  return (
    <div role="group" aria-label={etiqueta}>
      <span className="mb-1.5 block text-xs text-suave">{etiqueta}</span>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => alElegir(o.valor)}
            className={`min-h-11 rounded-xl border px-2 text-sm font-medium transition ${FOCO} ${
              valor === o.valor ? "border-tinta bg-realce ring-2 ring-tinta/30" : "border-linea hover:bg-realce"
            }`}
          >
            {o.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Deslizador({
  etiqueta,
  valor,
  minimo,
  maximo,
  paso,
  texto,
  alCambiar,
}: {
  etiqueta: string;
  valor: number;
  minimo: number;
  maximo: number;
  paso: number;
  texto: string;
  alCambiar(v: number): void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-xs text-suave">
        <span>{etiqueta}</span>
        <span className="tabular-nums text-tinta">{texto}</span>
      </label>
      <input
        id={id}
        type="range"
        min={minimo}
        max={maximo}
        step={paso}
        value={valor}
        aria-valuetext={texto}
        onChange={(e) => alCambiar(Number(e.target.value))}
        className={`h-11 w-full cursor-pointer accent-[var(--coral-profundo)] ${FOCO}`}
      />
    </div>
  );
}

export function Interruptor({
  etiqueta,
  activo,
  alCambiar,
}: {
  etiqueta: string;
  activo: boolean;
  alCambiar(v: boolean): void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
      <span>{etiqueta}</span>
      <input
        type="checkbox"
        checked={activo}
        onChange={(e) => alCambiar(e.target.checked)}
        className={`size-5 cursor-pointer accent-[var(--coral-profundo)] ${FOCO}`}
      />
    </label>
  );
}

export { FOCO };
