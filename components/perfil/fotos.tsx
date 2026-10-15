"use client";

import { useRef, useState } from "react";
import { Boton, Icono } from "@/components/ui";
import { borrarFoto, subirFoto } from "@/lib/fotos";
import { describirFotoIA } from "@/lib/medios";
import { MAX_FOTOS, PLANES, type Estudio, type Foto } from "@/lib/tipos";

// Galería de fotos propias de la marca (plan Imparable). Las piezas las usan como fondo de la portada
// para que el contenido se vea más humano. En el plan Constante se muestra la invitación a sumarse.
export function GaleriaFotos({ estudio, onCambio }: { estudio: Estudio; onCambio(fotos: Foto[]): void }) {
  const fotos = estudio.fotos ?? [];
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(0);
  const [error, setError] = useState("");

  if (!PLANES[estudio.plan].fotosPropias) {
    return (
      <div className="rounded-2xl border border-dashed border-linea bg-realce/60 p-5">
        <p className="font-semibold">Sumá tus propias fotos a las piezas</p>
        <p className="mt-1 text-sm text-suave">
          Con el plan {PLANES.avanzado.nombre} podés cargar fotos de tu equipo, tu local o tus productos, y las usamos
          en la portada de tus publicaciones, historias y reels. Es lo que más humaniza el contenido.
        </p>
        <a
          href="#plan"
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-coral px-4 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
        >
          Ver el plan {PLANES.avanzado.nombre}
          <Icono nombre="flecha" className="size-4" />
        </a>
      </div>
    );
  }

  async function agregar(archivos: FileList | null) {
    if (!archivos?.length) return;
    setError("");
    const lugar = MAX_FOTOS - fotos.length;
    const elegidas = [...archivos].slice(0, Math.max(0, lugar));
    if (archivos.length > lugar) setError(`Entran hasta ${MAX_FOTOS} fotos: sumamos ${elegidas.length}.`);
    if (elegidas.length === 0) return;
    setSubiendo(elegidas.length);
    const nuevas: Foto[] = [];
    for (const archivo of elegidas) {
      try {
        const foto = await subirFoto(estudio.id, archivo);
        // Una descripción corta (hecha por la IA, una sola vez) permite elegir la foto que va con cada tema.
        const descripcion = await describirFotoIA(estudio.id, foto.src);
        nuevas.push(descripcion ? { ...foto, descripcion } : foto);
      } catch (e) {
        setError(e instanceof Error ? e.message : "No pudimos subir una de las fotos.");
      }
      setSubiendo((n) => n - 1);
    }
    if (nuevas.length > 0) onCambio([...fotos, ...nuevas]);
    if (entrada.current) entrada.current.value = "";
  }

  async function quitar(foto: Foto) {
    onCambio(fotos.filter((f) => f.id !== foto.id));
    await borrarFoto(estudio.id, foto);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-suave">
          {fotos.length} de {MAX_FOTOS} fotos. Mejor con luz natural y sin texto encima.
        </p>
        <Boton onClick={() => entrada.current?.click()} disabled={subiendo > 0 || fotos.length >= MAX_FOTOS}>
          <Icono nombre="mas" className="size-4" />
          {subiendo > 0 ? `Subiendo ${subiendo}…` : "Subir fotos"}
        </Boton>
        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => void agregar(e.target.files)}
        />
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-[var(--coral)]/15 px-4 py-2.5 text-sm">
          {error}
        </p>
      )}

      {fotos.length > 0 ? (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {fotos.map((foto) => (
            <li key={foto.id} className="group relative aspect-square overflow-hidden rounded-xl border border-linea bg-realce">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto.src} alt="Foto de tu marca" className="size-full object-cover" loading="lazy" />
              <button
                type="button"
                onClick={() => void quitar(foto)}
                aria-label="Quitar esta foto"
                className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-tinta/80 text-fondo transition hover:bg-tinta"
              >
                <Icono nombre="cerrar" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl bg-realce px-4 py-6 text-center text-sm text-suave">
          Todavía no cargaste fotos. Subí algunas y las usamos en la portada de tus piezas.
        </p>
      )}
    </div>
  );
}
