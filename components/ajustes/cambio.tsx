"use client";

import { useState } from "react";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import { aplicarPatchMedido } from "@/lib/fondos/diseno";
import { pedirAjuste } from "@/lib/ia/cliente";
import type { RespuestaAjuste } from "@/lib/ia/interpretar-ajuste";
import type { Estudio, Pieza } from "@/lib/tipos";

// "¿Querés cambiar algo?": el pedido vuelve como un cambio para mirar antes de guardar. Nada se guarda
// hasta que la persona lo acepta; una aclaración se muestra como mensaje y la pieza no cambia.

export interface Propuesta {
  piezaId: string;
  pedido: string;
  antes: Pieza;
  despues: Pieza;
  mensaje: string;
  avisos: string[];
}

export interface EstadoCambio {
  propuesta: Propuesta | null;
  aclaracion: { piezaId: string; mensaje: string } | null;
  trabajando: boolean;
  error: string | null;
}

// `opciones` reemplaza el pedido al servidor y el guardado (lo usa la muestra interna, que no escribe nada).
export function useCambio(opciones?: {
  pedir?: (estudio: Estudio, pieza: Pieza, pedido: string) => Promise<RespuestaAjuste>;
  guardar?: (pieza: Pieza) => void;
}) {
  const { estudio, guardarPieza } = useEstudio();
  const [estado, setEstado] = useState<EstadoCambio>({ propuesta: null, aclaracion: null, trabajando: false, error: null });

  // Devuelve true si hubo una respuesta (cambio o aclaración); false si falló.
  async function pedir(pieza: Pieza, pedido: string): Promise<boolean> {
    if (!estudio || estado.trabajando) return false;
    setEstado({ propuesta: null, aclaracion: null, trabajando: true, error: null });
    try {
      const r = await (opciones?.pedir ?? pedirAjuste)(estudio, pieza, pedido);
      if (r.tipo === "aclaracion") {
        setEstado({ propuesta: null, aclaracion: { piezaId: pieza.id, mensaje: r.mensaje }, trabajando: false, error: null });
        return true;
      }
      if (r.tipo === "error") throw new Error(r.mensaje);
      const aplicado = await aplicarPatchMedido(pieza, estudio, r.patch);
      if (!aplicado.ok) throw new Error("No pudimos aplicar ese cambio. La placa no cambió: probá decirlo de otra forma.");
      setEstado({
        propuesta: {
          piezaId: pieza.id,
          pedido,
          antes: pieza,
          despues: { ...pieza, contenido: aplicado.contenido },
          mensaje: r.mensaje,
          avisos: aplicado.avisos,
        },
        aclaracion: null,
        trabajando: false,
        error: null,
      });
      return true;
    } catch (e) {
      setEstado({ propuesta: null, aclaracion: null, trabajando: false, error: e instanceof Error ? e.message : "Uy, algo falló. Probá de nuevo." });
      return false;
    }
  }

  // Guarda el cambio propuesto como una nueva versión de la pieza.
  function aceptar(): Pieza | null {
    const p = estado.propuesta;
    if (!p) return null;
    const guardada: Pieza = { ...p.despues, estado: "cambios", comentario: p.pedido, version: p.antes.version + 1 };
    if (opciones?.guardar) opciones.guardar(guardada);
    else guardarPieza(guardada, "cambios", p.pedido);
    setEstado({ propuesta: null, aclaracion: null, trabajando: false, error: null });
    return guardada;
  }

  function descartar() {
    setEstado((e) => ({ ...e, propuesta: null }));
  }

  const limpiar = () => setEstado({ propuesta: null, aclaracion: null, trabajando: false, error: null });

  return { ...estado, pedir, aceptar, descartar, limpiar };
}

// Antes y después lado a lado (también en el celular, en dos columnas angostas), con Aceptar y Descartar.
export function VistaPropuesta({
  propuesta,
  onAceptar,
  onDescartar,
}: {
  propuesta: Propuesta;
  onAceptar: () => void;
  onDescartar: () => void;
}) {
  const { estudio } = useEstudio();
  if (!estudio) return null;
  return (
    <div className="rounded-2xl border border-linea bg-panel p-3.5" data-propuesta>
      <p className="text-sm font-semibold">{propuesta.mensaje}</p>
      {propuesta.avisos.map((a) => (
        <p key={a} className="mt-1 text-[13px] text-suave">
          {a}
        </p>
      ))}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {[
          ["Antes", propuesta.antes],
          ["Después", propuesta.despues],
        ].map(([titulo, pieza]) => (
          <figure key={titulo as string} className="min-w-0">
            <figcaption className="mb-1 text-xs font-medium text-suave">{titulo as string}</figcaption>
            <Miniatura estudio={estudio} pieza={pieza as Pieza} className="rounded-lg shadow-sm" />
          </figure>
        ))}
      </div>
      {(propuesta.antes.contenido.texto !== propuesta.despues.contenido.texto ||
        propuesta.antes.contenido.hashtags.join(" ") !== propuesta.despues.contenido.hashtags.join(" ")) && (
        <div className="mt-3 rounded-xl bg-realce/70 p-3">
          <p className="text-xs font-semibold text-suave">Texto para la publicación, con el cambio</p>
          <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-line text-sm leading-relaxed">{propuesta.despues.contenido.texto}</p>
          <p className="mt-1.5 text-sm text-suave">{propuesta.despues.contenido.hashtags.join(" ") || "Sin hashtags"}</p>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Boton onClick={onDescartar} className="flex-1">
          Descartar
        </Boton>
        <Boton variante="primario" onClick={onAceptar} className="flex-1">
          <Icono nombre="check" className="size-4" /> Aceptar
        </Boton>
      </div>
    </div>
  );
}
