"use client";

import { useState } from "react";
import { BotonVideoAnimado } from "@/components/entrega/boton-video-animado";
import { ControlMovimiento } from "@/components/entrega/control-movimiento";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import { animableDe, fondoDeMarca } from "@/lib/exportar";
import { generarVideo } from "@/lib/medios";
import type { Pieza } from "@/lib/tipos";

// Reel animado (plan Imparable y Multimarcas): anima la foto de la pieza, o el fondo de la marca si no
// tiene foto, en un clip con IA. El título y el logo se superponen al descargar el reel.
// Se monta solo cuando el servicio de video está conectado.
// `pago`: el reel animado con IA (fal.ai) está conectado y el plan lo incluye. El movimiento gratis se ofrece siempre.
export function MediosDeLaPieza({ pieza, pago = false }: { pieza: Pieza; pago?: boolean }) {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  if (!estudio) return null;
  // Fondo de código animable (historia o reel): movimiento y video gratis, armados en el navegador.
  const gratis = animableDe(estudio, pieza) !== null && (
    <div className="rounded-2xl border border-linea p-3.5">
      <p className="text-sm font-semibold">Fondo con movimiento (gratis)</p>
      <p className="mt-0.5 text-[13px] leading-snug text-suave">
        Este fondo se mueve despacio en la vista previa. Podés bajar un video corto con el mismo texto, sin costo.
      </p>
      <div className="mt-2.5 flex flex-wrap items-start gap-2">
        <ControlMovimiento />
        <BotonVideoAnimado estudio={estudio} pieza={pieza} />
      </div>
    </div>
  );
  if (pieza.formato !== "reel" || !pago) return gratis || null;
  const propia = pieza.contenido.imagen;

  async function animar() {
    if (trabajando) return;
    setAviso(null);
    try {
      setTrabajando("Preparando la imagen…");
      // Una foto de la marca se anima tal cual; sin foto, se anima el fondo de la marca (no cuesta nada).
      const url = propia ?? fondoDeMarca(estudio!);
      setTrabajando("Animando… puede tardar un par de minutos");
      const v = await generarVideo({ cuentaId: estudio!.id, tema: pieza.tema, url, segundos: 10 });
      if (!v.ok) return setAviso(v.aviso || "No pudimos animar el reel.");
      const viva = piezas.find((p) => p.id === pieza.id) ?? pieza;
      guardarPieza({ ...viva, contenido: { ...viva.contenido, video: v.url } }, "editada", "Reel animado con IA");
      setAviso("Listo: tu reel ya tiene el fondo animado. Se usa al descargarlo.");
    } catch {
      setAviso("No pudimos preparar la imagen. Probá de nuevo.");
    } finally {
      setTrabajando(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {gratis}
      <div className="rounded-2xl border border-linea p-3.5">
      <p className="text-sm font-semibold">Dale movimiento a tu reel</p>
      <p className="mt-0.5 text-[13px] leading-snug text-suave">
        {pieza.contenido.video
          ? "Tu reel ya tiene el fondo animado. El título y el logo se suman al descargarlo."
          : propia
            ? "Animamos tu foto con IA y encima van tu título y tu logo. Tarda un par de minutos."
            : "Animamos el fondo de tu marca con IA y encima van tu título y tu logo. Tarda un par de minutos."}
      </p>
      <div className="mt-2.5">
        <Boton onClick={() => void animar()} disabled={!!trabajando}>
          <Icono nombre="play" className="size-4" />
          {pieza.contenido.video ? "Animarlo de nuevo" : "Animar el reel"}
        </Boton>
      </div>
      {trabajando && (
        <p className="mt-2 flex items-center gap-2 text-sm text-suave" role="status">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-coral" />
          {trabajando}
        </p>
      )}
      {aviso && !trabajando && <p className="mt-2 text-sm">{aviso}</p>}
      </div>
    </div>
  );
}
