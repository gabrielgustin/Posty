"use client";

import { useEffect, useState } from "react";
import { Escalado, LogoEstudio } from "@/components/piezas/base";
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

function Avatar({ marca, tamanio }: { marca: Estudio; tamanio: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-white/40"
      style={{ width: tamanio, height: tamanio, background: marca.colores.primario }}
    >
      <LogoEstudio estudio={marca} alto={tamanio * 0.58} color="#fff" soloSimbolo />
    </span>
  );
}

// Una escena quieta de la historia (la portada o la lista de puntos), con los controles
// de una historia de Instagram: barras de avance arriba y respuesta abajo.
export function Historia({ marca, pieza, escena = "portada", className = "" }: Props & { escena?: "portada" | "lista" }) {
  return (
    <div className={`${MARCO} ${className}`} style={{ background: marca.colores[escena === "lista" ? "fondo" : "primario"] }}>
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto}>
        <EscenaVertical estudio={marca} pieza={pieza} escena={{ tipo: escena }} />
      </Escalado>

      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/45 to-transparent p-2.5 pb-8 text-white">
        <div className="flex gap-1">
          <span className="h-0.5 flex-1 rounded-full bg-white" />
          <span className="h-0.5 flex-1 rounded-full bg-white" />
          <span className="h-0.5 flex-1 rounded-full bg-white/40" />
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Avatar marca={marca} tamanio={20} />
          <span className="min-w-0 truncate text-[10px] font-semibold drop-shadow">{marca.usuario}</span>
          <span className="text-[10px] opacity-80">3 h</span>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/50 to-transparent p-2.5 pt-8 text-white">
        <span className="min-w-0 flex-1 truncate rounded-full border border-white/70 px-2.5 py-1 text-[10px]">
          Enviar mensaje
        </span>
        <Icono nombre="corazon" className="size-4 shrink-0" />
        <Icono nombre="enviar" className="size-4 shrink-0" />
      </div>
    </div>
  );
}

// Reel en reproducción continua, con los controles de Reels: etiqueta arriba, acciones al costado,
// autor, texto y audio abajo, y una línea fina de avance. No lleva las barras segmentadas de las historias.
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

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/45 to-transparent px-3 pb-8 pt-3 text-white">
        <span className="text-[12px] font-bold drop-shadow">Reels</span>
        <Icono nombre="reel" className="size-4" />
      </div>

      <div className="pointer-events-none absolute bottom-16 right-2 flex flex-col items-center gap-3.5 text-white drop-shadow">
        <Icono nombre="corazon" className="size-5" />
        <Icono nombre="comentario" className="size-5" />
        <Icono nombre="enviar" className="size-5" />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-3 pb-3 pt-14 text-white">
        <div className="flex items-center gap-1.5 pr-9">
          <Avatar marca={marca} tamanio={20} />
          <span className="min-w-0 truncate text-[10px] font-semibold">{marca.usuario}</span>
          <span className="shrink-0 rounded-md border border-white/70 px-1.5 py-px text-[9px] font-medium">Seguir</span>
        </div>
        <p className="mt-1.5 truncate pr-9 text-[10px] leading-snug">{pieza.contenido.titulo}</p>
        <p className="mt-1 truncate pr-9 text-[9px] opacity-80">♪ Audio original · {marca.usuario}</p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/30">
        <div
          className="h-full bg-white transition-[width] ease-linear"
          style={{ width: `${((actual + 1) / total) * 100}%`, transitionDuration: `${DURACION.reel}ms` }}
        />
      </div>
    </div>
  );
}
