"use client";

import { useEffect, useState } from "react";
import { Escalado } from "@/components/piezas/base";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { Icono } from "@/components/ui";
import { paleta, variantePorId } from "@/lib/marca";
import { DURACION, escenasDe, laminasDe } from "@/lib/piezas";
import type { Estudio } from "@/lib/tipos";
import type { PiezaEjemplo } from "./contenido";

// Las piezas de la landing se dibujan con las mismas plantillas que usa el panel.
// Mientras la plantilla se mide, el marco muestra el color de fondo de la pieza.
const MARCO = "relative overflow-clip rounded-2xl shadow-xl shadow-black/15 ring-1 ring-black/5";

interface Props {
  marca: Estudio;
  pieza: PiezaEjemplo;
  className?: string;
}

export function Publicacion({ marca, pieza, className = "" }: Props) {
  return (
    <div className={`${MARCO} ${className}`} style={{ background: paleta(marca, variantePorId(pieza.id)).fondo }}>
      <Escalado ancho={POST.ancho} alto={POST.alto}>
        <PlantillaPost estudio={marca} pieza={pieza} />
      </Escalado>
    </div>
  );
}

// Carrusel que se pasa con los botones de abajo: no compite con el desplazamiento
// de la página ni tapa el contenido de las láminas.
export function Carrusel({ marca, pieza, className = "" }: Props) {
  const total = laminasDe(pieza);
  const [actual, setActual] = useState(0);
  const flecha = "grid size-8 place-items-center rounded-full border border-linea bg-panel text-tinta transition hover:bg-realce disabled:opacity-35";

  return (
    <div className={className}>
      <div className={MARCO} style={{ background: marca.colores.primario }}>
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${actual * 100}%)` }}
        >
          {Array.from({ length: total }, (_, i) => (
            <div key={i} className="w-full shrink-0" aria-hidden={i !== actual}>
              <Escalado ancho={POST.ancho} alto={POST.alto}>
                <LaminaCarrusel estudio={marca} pieza={pieza} indice={i} />
              </Escalado>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-center gap-3 text-[13px] text-suave">
        <button type="button" disabled={actual === 0} onClick={() => setActual(actual - 1)} aria-label="Lámina anterior" className={flecha}>
          <Icono nombre="izquierda" className="size-4" />
        </button>
        <span className="tabular-nums">
          Carrusel · {actual + 1} de {total}
        </span>
        <button type="button" disabled={actual === total - 1} onClick={() => setActual(actual + 1)} aria-label="Lámina siguiente" className={flecha}>
          <Icono nombre="derecha" className="size-4" />
        </button>
      </div>
    </div>
  );
}

// Una escena quieta de la historia: la portada o la lista de puntos.
export function Historia({ marca, pieza, escena = "portada", className = "" }: Props & { escena?: "portada" | "lista" }) {
  return (
    <div className={`${MARCO} ${className}`} style={{ background: marca.colores[escena === "lista" ? "fondo" : "primario"] }}>
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto}>
        <EscenaVertical estudio={marca} pieza={pieza} escena={{ tipo: escena }} />
      </Escalado>
    </div>
  );
}

// Reel en reproducción continua: pasa de escena sola, como en la vista previa del panel.
export function Reel({ marca, pieza, className = "" }: Props) {
  const escenas = escenasDe(pieza);
  const total = escenas.length;
  const [actual, setActual] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setInterval(() => setActual((i) => (i + 1) % total), DURACION.reel);
    return () => clearInterval(reloj);
  }, [total]);

  return (
    <div className={`${MARCO} ${className}`} style={{ background: marca.colores.primario }}>
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto}>
        <EscenaVertical key={actual} estudio={marca} pieza={pieza} escena={escenas[actual]} animada />
      </Escalado>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex gap-1 bg-gradient-to-b from-black/35 to-transparent p-2.5 pb-6">
        {escenas.map((_, i) => (
          <span key={i} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/40">
            <span
              key={`${i}-${actual}`}
              className="block h-full origin-left bg-white"
              style={
                i < actual
                  ? undefined
                  : i === actual
                    ? { animation: `llenar ${DURACION.reel}ms linear both` }
                    : { transform: "scaleX(0)" }
              }
            />
          </span>
        ))}
      </div>
    </div>
  );
}
