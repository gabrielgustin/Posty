"use client";

import { useState } from "react";
import Link from "next/link";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Encabezado, EtiquetaFormato, Icono, Tarjeta } from "@/components/ui";
import {
  copiar,
  descargar,
  descargarPaquete,
  descargarTodo,
  descargarVideo,
  imagenesDe,
  puedeGrabarVideo,
} from "@/lib/exportar";
import { fechaLarga, hoyISO } from "@/lib/fechas";
import { guionDe, laminasDe } from "@/lib/piezas";
import type { Estudio, Pieza } from "@/lib/tipos";

function BotonCopiar({ texto, children }: { texto: string; children: React.ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <Boton
      onClick={async () => {
        await copiar(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1800);
      }}
    >
      <Icono nombre={copiado ? "check" : "copiar"} className="size-4" />
      {copiado ? "Copiado" : children}
    </Boton>
  );
}

function Ficha({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const [tarea, setTarea] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  const { texto, hashtags } = pieza.contenido;

  async function hacer(nombre: string, accion: () => Promise<void>) {
    setTarea(nombre);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo preparar la descarga.");
    } finally {
      setTarea(null);
    }
  }

  const detalle = (
    <div className="mt-3 text-sm leading-relaxed">
      <p className={`whitespace-pre-line ${abierto ? "" : "line-clamp-2"}`}>{texto}</p>
      {abierto && vertical && (
        <ol className="mt-3 flex flex-col gap-1.5 border-t border-linea pt-3 text-suave">
          {guionDe(pieza).map((linea) => (
            <li key={linea}>{linea}</li>
          ))}
        </ol>
      )}
      <p className="mt-1.5 text-sky-700 dark:text-sky-400">{hashtags.join(" ")}</p>
      <button type="button" onClick={() => setAbierto(!abierto)} className="mt-1 text-suave underline underline-offset-4">
        {abierto ? "Ver menos" : vertical ? "Ver texto completo y guion" : "Ver texto completo"}
      </button>
    </div>
  );

  const bajarImagen = (lamina?: number) =>
    hacer(lamina === undefined ? "Preparando la imagen…" : `Preparando la lámina ${lamina + 1}…`, async () => {
      const [imagen] = await imagenesDe(estudio, pieza, lamina === undefined ? undefined : [lamina]);
      descargar(imagen.blob, imagen.nombre);
    });

  return (
    <Tarjeta className="p-4 md:p-5">
      <div className="flex gap-4 md:gap-5">
        <div className={`shrink-0 ${vertical ? "w-24 md:w-32" : "w-28 md:w-40"}`}>
          <Miniatura estudio={estudio} pieza={pieza} className="rounded-xl border border-linea" />
        </div>
        <div className="min-w-0 flex-1">
          <EtiquetaFormato formato={pieza.formato} />
          <h3 className="mt-1.5 text-base font-semibold leading-snug md:text-lg">{pieza.tema}</h3>
          <p className="mt-2 inline-flex items-start gap-2 rounded-lg bg-realce px-2.5 py-1.5 text-sm">
            <Icono nombre="reloj" className="mt-0.5 size-4 shrink-0 text-suave" />
            <span className="first-letter:uppercase">
              {fechaLarga(pieza.fecha)} · <strong className="font-semibold">{pieza.hora} h</strong>
            </span>
          </p>
          <div className="hidden md:block">
            {detalle}
          </div>
        </div>
      </div>
      <div className="md:hidden">
        {detalle}
      </div>

      {pieza.formato === "carrusel" && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-suave">Tocá una lámina para descargarla sola</p>
          <div className="sin-barra flex gap-2 overflow-x-auto">
            {Array.from({ length: laminasDe(pieza) }, (_, i) => (
              <button
                key={i}
                type="button"
                disabled={!!tarea}
                onClick={() => bajarImagen(i)}
                aria-label={`Descargar la lámina ${i + 1}`}
                className="group relative w-16 shrink-0 overflow-hidden rounded-lg border border-linea disabled:opacity-50"
              >
                <Miniatura estudio={estudio} pieza={pieza} lamina={i} />
                <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition group-hover:opacity-100">
                  <Icono nombre="entrega" className="size-4" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {pieza.formato === "post" && (
          <Boton variante="primario" disabled={!!tarea} onClick={() => bajarImagen()}>
            <Icono nombre="entrega" className="size-4" />
            Descargar imagen
          </Boton>
        )}
        {pieza.formato === "carrusel" && (
          <Boton
            variante="primario"
            disabled={!!tarea}
            onClick={() => hacer("Armando el ZIP del carrusel…", () => descargarPaquete(estudio, pieza))}
          >
            <Icono nombre="entrega" className="size-4" />
            Descargar carrusel (ZIP)
          </Boton>
        )}
        {vertical && (
          <>
            {puedeGrabarVideo() && (
              <Boton
                variante="primario"
                disabled={!!tarea}
                onClick={() =>
                  hacer("Preparando el video…", () =>
                    descargarVideo(estudio, pieza, (p) => setTarea(`Grabando el video… ${p}%`)),
                  )
                }
              >
                <Icono nombre="reel" className="size-4" />
                Descargar video
              </Boton>
            )}
            <Boton
              disabled={!!tarea}
              onClick={() => hacer("Armando el ZIP…", () => descargarPaquete(estudio, pieza))}
            >
              <Icono nombre="entrega" className="size-4" />
              Imágenes y guion (ZIP)
            </Boton>
          </>
        )}
        <BotonCopiar texto={texto}>Copiar texto</BotonCopiar>
        <BotonCopiar texto={hashtags.join(" ")}>Copiar hashtags</BotonCopiar>
      </div>
      <p aria-live="polite" className={`text-sm ${tarea || error ? "mt-3" : ""} ${error ? "text-red-700 dark:text-red-300" : "text-suave"}`}>
        {error ?? tarea}
      </p>
    </Tarjeta>
  );

}

export function Entrega() {
  const { listo, estudio, piezas } = useEstudio();
  const [progreso, setProgreso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!listo || !estudio) return null;

  const hoy = hoyISO();
  const aprobadas = piezas.filter((p) => p.estado === "aprobada");
  const proximas = aprobadas.filter((p) => p.fecha >= hoy);
  const pasadas = aprobadas.filter((p) => p.fecha < hoy).reverse();

  async function bajarTodo() {
    setError(null);
    setProgreso(`Preparando 1 de ${aprobadas.length}…`);
    try {
      await descargarTodo(estudio!, aprobadas, (hechas) =>
        setProgreso(hechas < aprobadas.length ? `Preparando ${hechas + 1} de ${aprobadas.length}…` : "Armando el ZIP…"),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo armar el ZIP.");
    } finally {
      setProgreso(null);
    }
  }

  return (
    <>
      <Encabezado
        titulo="Entrega"
        descripcion="Las piezas que aprobaste, listas para publicar: descargá el material, copiá el texto y respetá el horario sugerido."
      >
        {aprobadas.length > 0 && (
          <Boton onClick={bajarTodo} disabled={!!progreso}>
            <Icono nombre="entrega" className="size-4" />
            {progreso ?? `Descargar todo (${aprobadas.length})`}
          </Boton>
        )}
      </Encabezado>
      {error && <p className="mb-4 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {aprobadas.length === 0 ? (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-linea px-6 py-16 text-center">
          <div>
            <Icono nombre="entrega" className="mx-auto size-8 text-suave" />
            <p className="mt-3 font-medium">Todavía no hay piezas aprobadas</p>
            <p className="mt-1 text-sm text-suave">Cuando apruebes una pieza va a aparecer acá, lista para descargar.</p>
            <Link
              href={`/${estudio.slug}/aprobacion`}
              className="mt-5 inline-flex min-h-10 items-center rounded-xl border border-linea bg-panel px-4 text-sm font-medium hover:bg-realce"
            >
              Ir a aprobación
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {[
            { titulo: "Para publicar", lista: proximas },
            { titulo: "Fecha ya pasada", lista: pasadas },
          ]
            .filter((g) => g.lista.length > 0)
            .map((grupo) => (
              <section key={grupo.titulo}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  {grupo.titulo}
                  <span className="rounded-full bg-realce px-2 py-0.5 text-xs font-medium text-suave">{grupo.lista.length}</span>
                </h2>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {grupo.lista.map((p) => (
                    <Ficha key={p.id} estudio={estudio} pieza={p} />
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
