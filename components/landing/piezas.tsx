"use client";

import { useEffect, useRef, useState } from "react";
import { Escalado, LogoEstudio } from "@/components/piezas/base";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { Icono } from "@/components/ui";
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

// Los controles de Instagram de historias y reels se miden en cqw (ancho de la propia tarjeta),
// así se ven iguales en la portada, en el celular y en el escritorio, sin cortarse.
const CONTENEDOR = "[container-type:inline-size]";

function Avatar({ marca, className = "" }: { marca: Estudio; className?: string }) {
  return (
    <span
      className={`grid aspect-square shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-white/40 [&>div]:grid [&>div]:size-full [&>div]:place-items-center [&_svg]:size-[62%] ${className}`}
      style={{ background: marca.colores.primario }}
    >
      <LogoEstudio estudio={marca} alto={20} color="#fff" soloSimbolo />
    </span>
  );
}

interface PropsVertical extends Props {
  // Video ya hecho (mp4): se ve en lugar de las escenas dibujadas, con su portada mientras carga.
  video?: string;
  poster?: string;
  // Con false se ve solo la pieza, sin los controles de Instagram (portada, donde es decorativa).
  controles?: boolean;
}

// Una escena quieta de la historia (la portada o la lista de puntos), con los controles
// de una historia de Instagram: barras de avance arriba y respuesta abajo.
export function Historia({
  marca,
  pieza,
  escena = "portada",
  controles = true,
  animada = false,
  className = "",
}: PropsVertical & { escena?: "portada" | "lista"; animada?: boolean }) {
  const escenas = escenasDe(pieza);
  const total = escenas.length;
  const [actual, setActual] = useState(0);

  // Con animada la historia pasa sola por todas sus escenas, como una de verdad.
  useEffect(() => {
    if (!animada || total < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setInterval(() => setActual((i) => (i + 1) % total), DURACION.historia);
    return () => clearInterval(reloj);
  }, [animada, total]);

  return (
    <div
      className={`${MARCO} ${CONTENEDOR} ${className}`}
      style={{ background: marca.colores[escena === "lista" && !animada ? "fondo" : "primario"] }}
    >
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto}>
        <EscenaVertical
          key={animada ? actual : "fija"}
          estudio={marca}
          pieza={pieza}
          escena={animada ? escenas[actual] : { tipo: escena }}
          animada={animada}
        />
      </Escalado>

      {controles && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/35 to-transparent p-[4cqw] pb-[12cqw] text-white">
            <div className="flex gap-[1.6cqw]">
              {Array.from({ length: animada ? total : 3 }, (_, i) => {
                const hecha = i < (animada ? actual : 2);
                const enCurso = animada && i === actual;
                return (
                  <span key={i} className="h-[0.9cqw] flex-1 overflow-hidden rounded-full bg-white/40">
                    <span
                      className={`block h-full rounded-full bg-white ${hecha || enCurso ? "w-full" : "w-0"} ${enCurso ? "barra-historia" : ""}`}
                      style={enCurso ? { animationDuration: `${DURACION.historia}ms` } : undefined}
                    />
                  </span>
                );
              })}
            </div>
            <div className="mt-[3cqw] flex items-center gap-[2.4cqw]">
              <Avatar marca={marca} className="w-[9cqw]" />
              <span className="min-w-0 truncate text-[4.4cqw] font-semibold drop-shadow">{marca.usuario}</span>
              <span className="shrink-0 whitespace-nowrap text-[4.2cqw] opacity-80">3 h</span>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-[3cqw] bg-gradient-to-t from-black/40 to-transparent p-[4cqw] pt-[12cqw] text-white">
            <span className="min-w-0 flex-1 truncate rounded-full border border-white/70 px-[4cqw] py-[1.8cqw] text-[4.2cqw]">
              Enviar mensaje
            </span>
            <Icono nombre="corazon" className="size-[7cqw] shrink-0" />
            <Icono nombre="enviar" className="size-[7cqw] shrink-0" />
          </div>
        </>
      )}
    </div>
  );
}

// Reel en reproducción continua, con los controles de Reels: etiqueta arriba, acciones al costado,
// autor, texto y audio abajo, y una línea fina de avance. No lleva las barras segmentadas de las historias.
export function Reel({ marca, pieza, video, poster, controles = true, className = "" }: PropsVertical) {
  const escenas = escenasDe(pieza);
  const total = escenas.length;
  const [actual, setActual] = useState(0);
  const refVideo = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      refVideo.current?.pause();
      return;
    }
    if (video) return;
    const reloj = setInterval(() => setActual((i) => (i + 1) % total), DURACION.reel);
    return () => clearInterval(reloj);
  }, [total, video]);

  return (
    <div
      className={`${MARCO} ${CONTENEDOR} ${video ? "aspect-[9/16]" : ""} ${className}`}
      style={{ background: marca.colores.primario }}
    >
      {video ? (
        <video
          ref={refVideo}
          src={video}
          poster={poster}
          className="absolute inset-0 size-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
      ) : (
        <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto}>
          <EscenaVertical key={actual} estudio={marca} pieza={pieza} escena={escenas[actual]} animada />
        </Escalado>
      )}

      {controles && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/35 to-transparent px-[5cqw] pb-[12cqw] pt-[5cqw] text-white">
            <span className="text-[5.4cqw] font-bold drop-shadow">Reels</span>
            <Icono nombre="reel" className="size-[7cqw]" />
          </div>

          <div className="pointer-events-none absolute bottom-[26cqw] right-[3cqw] flex flex-col items-center gap-[6cqw] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
            <Icono nombre="corazon" className="size-[8cqw]" />
            <Icono nombre="comentario" className="size-[8cqw]" />
            <Icono nombre="enviar" className="size-[8cqw]" />
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-[5cqw] pb-[5cqw] pt-[22cqw] text-white">
            <div className="flex items-center gap-[2.4cqw] pr-[12cqw]">
              <Avatar marca={marca} className="w-[9cqw]" />
              <span className="min-w-0 truncate text-[4.2cqw] font-semibold">{marca.usuario}</span>
              <span className="shrink-0 whitespace-nowrap rounded-md border border-white/70 px-[2cqw] py-[0.4cqw] text-[3.6cqw] font-medium">
                Seguir
              </span>
            </div>
            <p className="mt-[2.4cqw] truncate pr-[12cqw] text-[4.2cqw] leading-snug">{pieza.contenido.titulo}</p>
            <p className="mt-[1.6cqw] truncate pr-[12cqw] text-[3.6cqw] opacity-80">♪ Audio original · {marca.usuario}</p>
          </div>

          {!video && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[0.9cqw] bg-white/30">
              <div
                className="h-full bg-white transition-[width] ease-linear"
                style={{ width: `${((actual + 1) / total) * 100}%`, transitionDuration: `${DURACION.reel}ms` }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Marco de una publicación del feed de Instagram, en 9:16 y del mismo tamaño que la historia y el
// reel: usuario arriba, la pieza (4:5), acciones y texto abajo. Todo se mide en cqw.
function MarcoFeed({
  marca,
  titulo,
  imagen,
  puntos,
  className = "",
}: {
  marca: Estudio;
  titulo: string;
  imagen: React.ReactNode;
  // Indicador de láminas de un carrusel, centrado entre las acciones.
  puntos?: { total: number; actual: number };
  className?: string;
}) {
  return (
    <div className={`${MARCO} ${CONTENEDOR} aspect-[9/16] bg-white text-tinta ${className}`}>
      <div className="flex items-center gap-[2.4cqw] px-[3.5cqw] py-[2.6cqw]">
        <Avatar marca={marca} className="w-[8cqw]" />
        <span className="min-w-0 flex-1 truncate text-[4cqw] font-semibold">{marca.usuario}</span>
        <span className="text-[5cqw] leading-none text-suave">···</span>
      </div>

      {imagen}

      <div className="px-[3.5cqw] pt-[2.6cqw]">
        <div className="relative flex items-center gap-[3cqw]">
          <Icono nombre="corazon" className="size-[6.4cqw]" />
          <Icono nombre="comentario" className="size-[6.4cqw]" />
          <Icono nombre="enviar" className="size-[6.4cqw]" />
          {puntos && (
            <span className="pointer-events-none absolute inset-x-0 flex justify-center gap-[1.1cqw]" aria-hidden>
              {Array.from({ length: puntos.total }, (_, i) => (
                <span
                  key={i}
                  className={`size-[1.5cqw] rounded-full ${i === puntos.actual ? "bg-[var(--coral)]" : "bg-black/20"}`}
                />
              ))}
            </span>
          )}
          <Icono nombre="guardar" className="ml-auto size-[6.4cqw]" />
        </div>
        <p className="mt-[2cqw] text-[3.6cqw] font-semibold">Les gusta a 128 personas</p>
        <p className="mt-[0.8cqw] line-clamp-2 text-[3.6cqw] leading-snug">
          <span className="font-semibold">{marca.usuario}</span> {titulo}
        </p>
        <p className="mt-[1.4cqw] text-[2.8cqw] uppercase tracking-wide text-suave">Hace 2 horas</p>
      </div>
    </div>
  );
}

// Publicación fija dentro del feed.
export function PublicacionFeed({ marca, pieza, className = "" }: Props) {
  return (
    <MarcoFeed
      marca={marca}
      titulo={pieza.contenido.titulo}
      className={className}
      imagen={
        <Escalado ancho={POST.ancho} alto={POST.alto}>
          <PlantillaPost estudio={marca} pieza={pieza} />
        </Escalado>
      }
    />
  );
}

// Carrusel dentro del feed: se pasa con las flechas de la propia imagen.
export function CarruselFeed({ marca, pieza, className = "" }: Props) {
  const total = laminasDe(pieza);
  const [actual, setActual] = useState(0);
  const flecha =
    "absolute top-1/2 grid size-[8cqw] -translate-y-1/2 place-items-center rounded-full bg-white/90 text-black shadow after:absolute after:-inset-4 after:content-['']";

  return (
    <MarcoFeed
      marca={marca}
      titulo={pieza.contenido.titulo}
      puntos={{ total, actual }}
      className={className}
      imagen={
        <div className="relative overflow-hidden">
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
          {actual > 0 && (
            <button type="button" onClick={() => setActual(actual - 1)} aria-label="Lámina anterior" className={`${flecha} left-[2cqw]`}>
              <Icono nombre="izquierda" className="size-[4.4cqw]" />
            </button>
          )}
          {actual < total - 1 && (
            <button type="button" onClick={() => setActual(actual + 1)} aria-label="Lámina siguiente" className={`${flecha} right-[2cqw]`}>
              <Icono nombre="derecha" className="size-[4.4cqw]" />
            </button>
          )}
          <span className="pointer-events-none absolute right-[2.5cqw] top-[2.5cqw] rounded-full bg-black/60 px-[2cqw] py-[0.6cqw] text-[3cqw] font-medium tabular-nums text-white">
            {actual + 1}/{total}
          </span>
        </div>
      }
    />
  );
}
