"use client";

import { useEffect, useRef, useState } from "react";
import { PLANES } from "@/lib/tipos";
import type { Ejemplo } from "./contenido";
import { CarruselFeed, Historia, PublicacionFeed, Reel } from "./piezas";

const FORMATOS = [
  { id: "post", nombre: "Publicación del feed", aclaracion: "la que queda en tu perfil" },
  { id: "carrusel", nombre: "Carrusel", aclaracion: "se desliza" },
  { id: "historia", nombre: "Historia", aclaracion: "dura 24 horas" },
  { id: "reel", nombre: "Reel", aclaracion: `video corto · plan ${PLANES.avanzado.nombre}` },
] as const;

// Cada cuánto pasa solo al formato siguiente.
const AVANCE_MS = 4000;

function Flecha({ lado, onClick }: { lado: "anterior" | "siguiente"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={lado === "anterior" ? "Formato anterior" : "Formato siguiente"}
      className="grid size-12 shrink-0 place-items-center rounded-full bg-tinta text-fondo transition hover:scale-105"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={lado === "anterior" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

// Carrusel de formatos de una marca de ejemplo. Avanza solo cada 4 s mientras se ve en pantalla y se queda quieto
// en cuanto la persona toca una flecha, un punto, desliza con el dedo o usa el teclado. Con «reducir movimiento»
// no avanza solo. Al cambiar de rubro vuelve a la publicación.
export function CarruselFormatos({ ejemplo }: { ejemplo: Ejemplo }) {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [enPantalla, setEnPantalla] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const toque = useRef<number | null>(null);
  const { marca } = ejemplo;

  // Al cambiar de marca, arranca de nuevo desde la publicación (se ajusta durante el render, sin efecto).
  const [marcaVista, setMarcaVista] = useState(marca.id);
  if (marcaVista !== marca.id) {
    setMarcaVista(marca.id);
    setActual(0);
  }

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const observador = new IntersectionObserver(([e]) => setEnPantalla(e.isIntersecting), { threshold: 0.4 });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (pausado || !enPantalla || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setTimeout(() => setActual((i) => (i + 1) % FORMATOS.length), AVANCE_MS);
    return () => clearTimeout(reloj);
  }, [actual, pausado, enPantalla]);

  const ir = (i: number) => {
    setPausado(true);
    setActual((i + FORMATOS.length) % FORMATOS.length);
  };

  const formato = FORMATOS[actual];
  const pieza =
    formato.id === "post" ? (
      <PublicacionFeed marca={marca} pieza={ejemplo.post} />
    ) : formato.id === "carrusel" ? (
      <CarruselFeed marca={marca} pieza={ejemplo.carrusel} />
    ) : formato.id === "historia" ? (
      <Historia marca={marca} pieza={ejemplo.historia} escena="lista" animada />
    ) : (
      <Reel marca={marca} pieza={ejemplo.reel} video={ejemplo.video} poster={ejemplo.poster} />
    );

  return (
    <div
      ref={raiz}
      role="group"
      aria-roledescription="carrusel"
      aria-label={`Formatos de ${marca.nombre}`}
      className="flex flex-col items-center gap-5"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") ir(actual + 1);
        else if (e.key === "ArrowLeft") ir(actual - 1);
      }}
    >
      <div className="flex items-center gap-4">
        <span className="hidden sm:block">
          <Flecha lado="anterior" onClick={() => ir(actual - 1)} />
        </span>
        <div
          className="w-[min(72vw,300px)] touch-pan-y"
          onPointerDown={(e) => {
            toque.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (toque.current === null) return;
            const dx = e.clientX - toque.current;
            toque.current = null;
            if (Math.abs(dx) > 40) ir(actual + (dx < 0 ? 1 : -1));
          }}
        >
          <div key={`${marca.id}-${formato.id}`} className="formato-entra">
            {pieza}
          </div>
        </div>
        <span className="hidden sm:block">
          <Flecha lado="siguiente" onClick={() => ir(actual + 1)} />
        </span>
      </div>

      {/* En el celular las flechas van debajo de la pieza, junto a los puntos. */}
      <div className="flex items-center gap-3">
        <span className="sm:hidden">
          <Flecha lado="anterior" onClick={() => ir(actual - 1)} />
        </span>
        <div className="flex items-center">
          {FORMATOS.map((f, i) => (
            <button
              key={f.id}
              type="button"
              onClick={() => ir(i)}
              aria-label={f.nombre}
              aria-current={i === actual ? "true" : undefined}
              className="grid size-11 place-items-center"
            >
              <span
                className={`block h-2.5 rounded-full transition-all duration-300 ${i === actual ? "w-7 bg-[var(--coral)]" : "w-2.5 bg-tinta/25"}`}
              />
            </button>
          ))}
        </div>
        <span className="sm:hidden">
          <Flecha lado="siguiente" onClick={() => ir(actual + 1)} />
        </span>
      </div>
      <p className="text-center font-[Poppins,system-ui,sans-serif] text-[15px] font-semibold" aria-live="polite">
        {formato.nombre} <span className="font-[Inter_Variable,Inter,sans-serif] font-normal text-suave">· {formato.aclaracion}</span>
      </p>
    </div>
  );
}
