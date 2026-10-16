"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Boton, Icono } from "@/components/ui";
import { descargar } from "@/lib/descarga";
import { descargarVideoAnimado, extensionDeVideo, imagenesDe } from "@/lib/exportar";
import type { Estudio, Pieza } from "@/lib/tipos";

const sinCambios = () => () => {};

// Video del fondo animado + los textos de la pieza, armado en el navegador sin costo. Si el navegador no
// puede grabar video, el botón avisa y descarga la imagen fija.
export function BotonVideoAnimado({
  estudio,
  pieza,
  variante = "secundario",
  alTerminar,
}: {
  estudio: Estudio;
  pieza: Pieza;
  variante?: "primario" | "secundario";
  alTerminar?: () => void;
}) {
  const extension = useSyncExternalStore(sinCambios, extensionDeVideo, () => null);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const cancelador = useRef<AbortController | null>(null);
  const grabando = progreso !== null;

  async function descargarVideo() {
    const control = new AbortController();
    cancelador.current = control;
    setAviso(null);
    setProgreso(0);
    try {
      await descargarVideoAnimado(estudio, pieza, {
        alAvanzar: setProgreso,
        senal: control.signal,
      });
      setAviso("Listo: el video se descargó.");
      alTerminar?.();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") setAviso("Cancelaste la descarga del video.");
      else setAviso(e instanceof Error ? e.message : "No pudimos armar el video. Probá de nuevo.");
    } finally {
      cancelador.current = null;
      setProgreso(null);
    }
  }

  async function descargarFija() {
    setAviso(null);
    setProgreso(0);
    try {
      const [imagen] = await imagenesDe(estudio, pieza, [0]);
      descargar(imagen.blob, imagen.nombre);
      alTerminar?.();
    } catch {
      setAviso("No pudimos preparar la imagen. Probá de nuevo.");
    } finally {
      setProgreso(null);
    }
  }

  if (!extension) {
    return (
      <div className="flex flex-col items-start gap-1.5">
        <Boton variante={variante} disabled={grabando} onClick={() => void descargarFija()}>
          <Icono nombre="entrega" className="size-4" />
          Descargar imagen fija
        </Boton>
        <p className="max-w-xs text-xs leading-snug text-suave">
          Este navegador no puede grabar video, así que se descarga la imagen fija. Probá con Chrome o Edge desde una compu para el video
          animado.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      {grabando ? (
        <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="text-sm text-suave">Grabando el video… {progreso} %. Dejá esta pestaña a la vista.</span>
          <Boton variante="sutil" onClick={() => cancelador.current?.abort()}>
            Cancelar
          </Boton>
        </div>
      ) : (
        <Boton variante={variante} onClick={() => void descargarVideo()}>
          <Icono nombre="reel" className="size-4" />
          Descargar video animado ({extension === "mp4" ? "MP4" : "WebM"})
        </Boton>
      )}
      {aviso && !grabando && (
        <p className="text-xs leading-snug text-suave" aria-live="polite">
          {aviso}
        </p>
      )}
    </div>
  );
}
