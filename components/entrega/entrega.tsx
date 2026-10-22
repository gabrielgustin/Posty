"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { BotonVideoAnimado } from "./boton-video-animado";
import { ControlMovimiento } from "./control-movimiento";
import { Boton, Encabezado, EtiquetaFormato, Icono, Tarjeta } from "@/components/ui";
import {
  animableDe,
  compartirArchivos,
  copiar,
  descargar,
  descargarPaquete,
  descargarTodo,
  descargarVideo,
  descripcionDe,
  imagenesDe,
  prepararParaCompartir,
  puedeCompartirArchivos,
  puedeGrabarVideo,
} from "@/lib/exportar";
import { fechaLarga, hoyISO } from "@/lib/fechas";
import { guionDe, laminasDe } from "@/lib/piezas";
import type { Estudio, Pieza } from "@/lib/tipos";

const PASOS = ["Descargá o compartí el material", "Copiá el texto y los hashtags", "Publicá en el horario sugerido", "Marcala como publicada"];

function diasHasta(fecha: string) {
  return Math.round((Date.parse(fecha) - Date.parse(hoyISO())) / 86_400_000);
}

// Cuándo toca publicar, dicho como lo diría una persona.
function cuando(fecha: string) {
  const dias = diasHasta(fecha);
  if (dias < 0) return { texto: "Lista para publicar", color: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" };
  if (dias === 0) return { texto: "Se publica hoy", color: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" };
  if (dias === 1) return { texto: "Se publica mañana", color: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200" };
  return { texto: `Faltan ${dias} días`, color: "bg-realce text-suave" };
}

export function BotonCopiar({ texto, children }: { texto: string; children: React.ReactNode }) {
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
  const { guardarPieza, anotar } = useEstudio();
  const [tarea, setTarea] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  // Compartir directo a Instagram: solo en navegadores que pueden mandar archivos al menú de compartir.
  // (en el servidor y en la primera pintura vale false, para no desfasar la página).
  const puedeCompartir = useSyncExternalStore(
    () => () => {},
    puedeCompartirArchivos,
    () => false,
  );
  const [paraCompartir, setParaCompartir] = useState<File[] | null>(null);
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  const animable = animableDe(estudio, pieza) !== null;
  const publicada = pieza.estado === "publicada";
  const { texto, hashtags } = pieza.contenido;
  const momento = cuando(pieza.fecha);

  async function hacer(nombre: string, accion: () => Promise<void>) {
    setTarea(nombre);
    setError(null);
    try {
      await accion();
      anotar(pieza, "descargada");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Uy, algo falló al preparar la descarga. Probá de nuevo.");
    } finally {
      setTarea(null);
    }
  }

  // Paso 1: arma los archivos y copia la descripción. El menú de compartir se abre en el paso 2, con un toque nuevo.
  const prepararInstagram = () =>
    hacer("Preparando para Instagram…", async () => {
      const archivos = await prepararParaCompartir(estudio, pieza, (p) => setTarea(`Preparando el video… ${p}%`));
      await copiar(descripcionDe(pieza));
      setParaCompartir(archivos);
    });

  async function abrirInstagram() {
    if (!paraCompartir) return;
    setError(null);
    try {
      if (await compartirArchivos(paraCompartir)) anotar(pieza, "descargada", "Compartida a Instagram");
    } catch {
      setError("No pudimos abrir el menú de compartir. Probá descargando el material.");
    }
  }

  const bajarImagen = (lamina?: number) =>
    hacer(lamina === undefined ? "Preparando la imagen…" : `Preparando la lámina ${lamina + 1}…`, async () => {
      const [imagen] = await imagenesDe(estudio, pieza, lamina === undefined ? undefined : [lamina]);
      descargar(imagen.blob, imagen.nombre);
    });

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
      <button type="button" onClick={() => setAbierto(!abierto)} className="toque mt-1 text-suave underline underline-offset-4">
        {abierto ? "Ver menos" : vertical ? "Ver texto completo y guion" : "Ver texto completo"}
      </button>
    </div>
  );

  return (
    <Tarjeta className="p-4 md:p-5">
      <div className="flex flex-wrap gap-4 md:flex-nowrap md:gap-5">
        <div className={`shrink-0 ${vertical ? "w-24 md:w-32" : "w-28 md:w-40"}`}>
          <Miniatura estudio={estudio} pieza={pieza} className="rounded-xl border border-linea" />
          {animable && <ControlMovimiento className="mt-2 !min-h-11 md:min-h-9 w-full !px-2 !text-xs" />}
        </div>
        <div className="min-w-[min(12rem,100%)] flex-1 md:min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {!publicada && <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${momento.color}`}>{momento.texto}</span>}
            <EtiquetaFormato formato={pieza.formato} />
          </div>
          <h3 className="mt-2 text-base font-semibold leading-snug md:text-lg">{pieza.tema}</h3>
          <p className="mt-2 inline-flex items-start gap-2 text-sm">
            <Icono nombre="reloj" className="mt-0.5 size-4 shrink-0 text-suave" />
            <span className="first-letter:uppercase">
              {fechaLarga(pieza.fecha)} · <strong className="font-semibold">{pieza.hora} h</strong>
            </span>
          </p>
          <div className="hidden md:block">{detalle}</div>
        </div>
      </div>
      <div className="md:hidden">{detalle}</div>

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

      {!publicada && puedeCompartir && (
        <div className="mt-4 rounded-2xl bg-realce p-3.5 md:p-4">
          {paraCompartir ? (
            <>
              <p className="text-sm">
                <strong>Listo.</strong> Ya copiamos el texto y los hashtags: elegí Instagram en el menú y pegalos como
                descripción.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Boton variante="primario" className="min-h-11" onClick={abrirInstagram}>
                  <Icono nombre="entrega" className="size-4" />
                  Compartir en Instagram
                </Boton>
                <Boton variante="sutil" onClick={() => setParaCompartir(null)}>
                  Cancelar
                </Boton>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm">
                <strong>Publicalo en Instagram desde acá.</strong> Armamos el material y lo mandás a la app en dos
                toques.
              </p>
              <Boton variante="primario" className="min-h-11" disabled={!!tarea} onClick={prepararInstagram}>
                <Icono nombre="entrega" className="size-4" />
                Publicar en Instagram
              </Boton>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {pieza.formato === "post" && (
          <Boton variante={publicada || puedeCompartir ? "secundario" : "primario"} disabled={!!tarea} onClick={() => bajarImagen()}>
            <Icono nombre="entrega" className="size-4" />
            Descargar imagen
          </Boton>
        )}
        {pieza.formato === "carrusel" && (
          <Boton
            variante={publicada || puedeCompartir ? "secundario" : "primario"}
            disabled={!!tarea}
            onClick={() => hacer("Armando el ZIP del carrusel…", () => descargarPaquete(estudio, pieza))}
          >
            <Icono nombre="entrega" className="size-4" />
            Descargar carrusel (ZIP)
          </Boton>
        )}
        {vertical && (
          <>
            {animable && (
              <BotonVideoAnimado
                estudio={estudio}
                pieza={pieza}
                variante={publicada || puedeCompartir ? "secundario" : "primario"}
                alTerminar={() => anotar(pieza, "descargada", "Video animado descargado")}
              />
            )}
            {puedeGrabarVideo() && (
              <Boton
                variante={publicada || puedeCompartir ? "secundario" : "primario"}
                disabled={!!tarea}
                onClick={() =>
                  hacer("Preparando el video…", () => descargarVideo(estudio, pieza, (p) => setTarea(`Grabando el video… ${p}%`)))
                }
              >
                <Icono nombre="reel" className="size-4" />
                Descargar video
              </Boton>
            )}
            <Boton disabled={!!tarea} onClick={() => hacer("Armando el ZIP…", () => descargarPaquete(estudio, pieza))}>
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

      <div className="mt-4 border-t border-linea pt-4">
        {publicada ? (
          <button
            type="button"
            onClick={() => guardarPieza({ ...pieza, estado: "aprobada" })}
            className="text-sm text-suave underline underline-offset-4 hover:text-tinta"
          >
            Todavía no la publiqué
          </button>
        ) : (
          <Boton className="w-full sm:w-auto" onClick={() => guardarPieza({ ...pieza, estado: "publicada" }, "publicada")}>
            <Icono nombre="check" className="size-4" />
            Ya la publiqué
          </Boton>
        )}
      </div>
    </Tarjeta>
  );
}

export function Entrega() {
  const { listo, estudio, piezas, anotar } = useEstudio();
  const [verPublicadas, setVerPublicadas] = useState(false);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!listo || !estudio) return null;

  const porPublicar = piezas.filter((p) => p.estado === "aprobada");
  const publicadas = piezas.filter((p) => p.estado === "publicada").reverse();
  const grupos = [
    { titulo: "Para hoy", lista: porPublicar.filter((p) => diasHasta(p.fecha) <= 0) },
    { titulo: "Próximos 7 días", lista: porPublicar.filter((p) => diasHasta(p.fecha) > 0 && diasHasta(p.fecha) <= 7) },
    { titulo: "Más adelante", lista: porPublicar.filter((p) => diasHasta(p.fecha) > 7) },
  ].filter((g) => g.lista.length > 0);
  const porAprobar = piezas.filter((p) => p.estado === "pendiente" || p.estado === "cambios").length;

  async function bajarTodo() {
    setError(null);
    setProgreso(`Preparando 1 de ${porPublicar.length}…`);
    try {
      await descargarTodo(estudio!, porPublicar, (hechas) =>
        setProgreso(hechas < porPublicar.length ? `Preparando ${hechas + 1} de ${porPublicar.length}…` : "Armando el ZIP…"),
      );
      porPublicar.forEach((p) => anotar(p, "descargada", "Descarga completa"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Uy, algo falló al armar el ZIP. Probá de nuevo.");
    } finally {
      setProgreso(null);
    }
  }

  return (
    <>
      <Encabezado titulo="Entrega" descripcion="Tu material aprobado, listo para subir a las redes. Acá ves qué toca publicar y cuándo.">
        <div className="flex rounded-xl border border-linea bg-panel p-1 text-sm font-medium">
          {[
            { publicadas: false, nombre: `Para publicar (${porPublicar.length})` },
            { publicadas: true, nombre: `Publicadas (${publicadas.length})` },
          ].map((o) => (
            <button
              key={o.nombre}
              type="button"
              aria-pressed={verPublicadas === o.publicadas}
              onClick={() => setVerPublicadas(o.publicadas)}
              className={`min-h-11 md:min-h-9 rounded-lg px-3.5 transition ${verPublicadas === o.publicadas ? "bg-tinta text-fondo" : "text-suave hover:text-tinta"}`}
            >
              {o.nombre}
            </button>
          ))}
        </div>
      </Encabezado>

      {!verPublicadas && porPublicar.length > 0 && (
        <Tarjeta className="mb-6 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {PASOS.map((paso, i) => (
                <li key={paso} className="flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-realce text-xs font-semibold tabular-nums">{i + 1}</span>
                  {paso}
                </li>
              ))}
            </ol>
            <Boton onClick={bajarTodo} disabled={!!progreso}>
              <Icono nombre="entrega" className="size-4" />
              {progreso ?? `Descargar todo (${porPublicar.length})`}
            </Boton>
          </div>
          {error && <p className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
        </Tarjeta>
      )}

      {verPublicadas ? (
        publicadas.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-linea px-6 py-14 text-center text-sm text-suave">
            Todavía no marcaste ninguna pieza como publicada.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {publicadas.map((p) => (
              <Ficha key={p.id} estudio={estudio} pieza={p} />
            ))}
          </div>
        )
      ) : grupos.length === 0 ? (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-linea px-6 py-16 text-center">
          <div>
            <Icono nombre="aprobar" className="mx-auto size-8 text-emerald-600" />
            <p className="mt-3 font-medium">Estás al día: no hay nada pendiente de publicar</p>
            <p className="mt-1 text-sm text-suave">
              {porAprobar > 0
                ? `Tenés ${porAprobar} ${porAprobar === 1 ? "pieza esperando" : "piezas esperando"} tu aprobación.`
                : "Cuando apruebes una pieza va a aparecer acá, lista para descargar."}
            </p>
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
          {grupos.map((grupo) => (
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
