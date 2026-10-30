"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Escalado, LogoEstudio } from "@/components/piezas/base";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { Icono } from "@/components/ui";
import { fechaCorta } from "@/lib/fechas";
import { DURACION, escenasDe, laminasDe } from "@/lib/piezas";
import type { Estudio, Pieza } from "@/lib/tipos";

function Avatar({
  estudio,
  tamanio = 32,
}: {
  estudio: Estudio;
  tamanio?: number;
}) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-black/10"
      style={{
        width: tamanio,
        height: tamanio,
        background: estudio.logo.tipo === "imagen" && !estudio.logo.src ? "var(--realce)" : estudio.colores.primario,
      }}
    >
      {estudio.logo.tipo === "imagen" && !estudio.logo.src ? null : estudio.logo.tipo === "imagen" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={estudio.logo.src}
          alt=""
          className="size-full object-contain p-1"
        />
      ) : (
        <LogoEstudio
          estudio={estudio}
          alto={tamanio * 0.55}
          color="#fff"
          soloSimbolo
        />
      )}
    </span>
  );
}

function Carrusel({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const total = laminasDe(pieza);
  const pista = useRef<HTMLDivElement>(null);
  const [actual, setActual] = useState(0);

  function ir(indice: number) {
    const el = pista.current;
    if (el) el.scrollTo({ left: el.clientWidth * indice, behavior: "smooth" });
  }

  return (
    <div className="relative">
      <div
        ref={pista}
        onScroll={(e) => {
          const el = e.currentTarget;
          setActual(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="sin-barra flex snap-x snap-mandatory overflow-x-auto"
      >
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="w-full shrink-0 snap-center">
            <Escalado ancho={POST.ancho} alto={POST.alto}>
              <LaminaCarrusel estudio={estudio} pieza={pieza} indice={i} />
            </Escalado>
          </div>
        ))}
      </div>
      {actual > 0 && (
        <button
          type="button"
          onClick={() => ir(actual - 1)}
          aria-label="Lámina anterior"
          className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black shadow after:absolute after:-inset-2 after:content-['']"
        >
          <Icono nombre="izquierda" className="size-4" />
        </button>
      )}
      {actual < total - 1 && (
        <button
          type="button"
          onClick={() => ir(actual + 1)}
          aria-label="Lámina siguiente"
          className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black shadow after:absolute after:-inset-2 after:content-['']"
        >
          <Icono nombre="derecha" className="size-4" />
        </button>
      )}
      <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium tabular-nums text-white">
        {actual + 1}/{total}
      </span>
      <div className="absolute inset-x-0 -bottom-5 flex justify-center gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`size-1.5 rounded-full ${i === actual ? "bg-sky-500" : "bg-suave/40"}`}
          />
        ))}
      </div>
    </div>
  );
}

// Vista previa animada de una historia o un reel, con los controles de Instagram encima.
function Vertical({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const escenas = useMemo(() => escenasDe(pieza), [pieza]);
  const duracion = DURACION[pieza.formato === "historia" ? "historia" : "reel"];
  const [actual, setActual] = useState(0);
  const [vuelta, setVuelta] = useState(0);
  const [pausada, setPausada] = useState(false);
  const indice = Math.min(actual, escenas.length - 1);

  useEffect(() => {
    if (pausada) return;
    const reloj = setTimeout(() => {
      setActual((i) => (i + 1) % escenas.length);
      setVuelta((v) => v + 1);
    }, duracion);
    return () => clearTimeout(reloj);
  }, [indice, vuelta, pausada, duracion, escenas.length]);

  function saltar(delta: number) {
    setActual((indice + delta + escenas.length) % escenas.length);
    setVuelta((v) => v + 1);
    setPausada(false);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      <Escalado
        key={`${indice}-${vuelta}`}
        ancho={VERTICAL.ancho}
        alto={VERTICAL.alto}
      >
        <EscenaVertical
          estudio={estudio}
          pieza={pieza}
          escena={escenas[indice]}
          animada
        />
      </Escalado>

      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/45 to-transparent p-3 pb-10">
        {pieza.formato === "historia" && (
          <div className="mb-3 flex gap-1">
            {escenas.map((_, i) => (
              <span
                key={i}
                className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/35"
              >
                <span
                  key={`${i}-${vuelta}`}
                  className="block h-full origin-left bg-white"
                  style={
                    i < indice
                      ? undefined
                      : i === indice
                        ? {
                            animation: `llenar ${duracion}ms linear both`,
                            animationPlayState: pausada ? "paused" : "running",
                          }
                        : { transform: "scaleX(0)" }
                  }
                />
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 text-white">
          <Avatar estudio={estudio} tamanio={30} />
          <span className="text-[13px] font-semibold drop-shadow">
            {estudio.usuario}
          </span>
          <span className="text-xs opacity-80">
            {pieza.formato === "reel" ? "Reel" : "Historia"}
          </span>
        </div>
      </div>

      {pieza.formato === "reel" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 bg-gradient-to-t from-black/60 to-transparent p-3 pt-16 text-white">
          <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-snug drop-shadow">
            <span className="font-semibold">{estudio.usuario}</span>{" "}
            {pieza.contenido.texto.split("\n")[0]}
          </p>
          <div className="flex flex-col items-center gap-3.5 pb-1">
            <Icono nombre="corazon" className="size-6" />
            <Icono nombre="comentario" className="size-6" />
            <Icono nombre="enviar" className="size-6" />
          </div>
        </div>
      )}

      <button
        type="button"
        aria-label="Escena anterior"
        onClick={() => saltar(-1)}
        className="absolute inset-y-0 left-0 w-[28%]"
      />
      <button
        type="button"
        aria-label="Escena siguiente"
        onClick={() => saltar(1)}
        className="absolute inset-y-0 right-0 w-[28%]"
      />
      <button
        type="button"
        aria-label={pausada ? "Reproducir" : "Pausar"}
        onClick={() => {
          // Al reanudar, la escena arranca de nuevo para que la barra y el reloj coincidan.
          if (pausada) setVuelta((v) => v + 1);
          setPausada(!pausada);
        }}
        className="absolute inset-y-0 left-[28%] grid w-[44%] place-items-center"
      >
        {pausada && (
          <span className="grid size-14 place-items-center rounded-full bg-black/55 text-white">
            <Icono nombre="play" className="size-6" />
          </span>
        )}
      </button>
    </div>
  );
}

function Pie({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const [abierto, setAbierto] = useState(false);
  const { texto, hashtags } = pieza.contenido;
  return (
    <div className="px-3.5 pb-4 pt-2 text-[13px] leading-relaxed">
      <p className={`whitespace-pre-line ${abierto ? "" : "line-clamp-3"}`}>
        <span className="font-semibold">{estudio.usuario}</span> {texto}
        {abierto && (
          <span className="mt-1 block text-sky-600 dark:text-sky-400">
            {hashtags.join(" ")}
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        className="relative text-suave after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']"
      >
        {abierto ? "ver menos" : "… más"}
      </button>
      <p className="mt-1.5 text-xs uppercase tracking-wide text-suave">
        Programada · {fechaCorta(pieza.fecha)} · {pieza.hora} h
      </p>
    </div>
  );
}

// Muestra la pieza como se vería publicada en Instagram.
export function MarcoInstagram({
  estudio,
  pieza,
}: {
  estudio: Estudio;
  pieza: Pieza;
}) {
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  const clave = `${pieza.id}-${pieza.version}-${pieza.contenido.titulo}`;

  if (vertical) {
    return (
      <div className="mx-auto w-full max-w-[300px]">
        <Vertical key={clave} estudio={estudio} pieza={pieza} />
        <p className="mt-2 text-center text-xs text-suave">
          Tocá los costados para pasar de escena y el centro para pausar.
        </p>
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[400px] overflow-hidden rounded-2xl border border-linea bg-panel">
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <Avatar estudio={estudio} />
        <span className="flex-1 truncate text-[13px] font-semibold">
          {estudio.usuario}
        </span>
        <span className="text-lg leading-none text-suave">···</span>
      </header>
      {pieza.formato === "carrusel" ? (
        <Carrusel key={clave} estudio={estudio} pieza={pieza} />
      ) : (
        <Escalado ancho={POST.ancho} alto={POST.alto}>
          <PlantillaPost estudio={estudio} pieza={pieza} />
        </Escalado>
      )}
      <div className="flex items-center gap-3.5 px-3.5 pt-3">
        <Icono nombre="corazon" className="size-6" />
        <Icono nombre="comentario" className="size-6" />
        <Icono nombre="enviar" className="size-6" />
        <Icono nombre="guardar" className="ml-auto size-6" />
      </div>
      <Pie estudio={estudio} pieza={pieza} />
    </article>
  );
}
