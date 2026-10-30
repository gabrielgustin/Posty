"use client";

import { useState } from "react";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import { aplicarPatchMedido, contenidoConFondoIA } from "@/lib/fondos/diseno";
import { pedirAjuste } from "@/lib/ia/cliente";
import { aprenderDelPedido } from "@/lib/ia/pautas";
import type { RespuestaAjuste } from "@/lib/ia/interpretar-ajuste";
import { fondoPorId } from "@/lib/fondos/registro";
import { crearFondoIA } from "@/lib/medios";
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
  // Pidió un fondo creado con IA: se ofrece crearlo, con los de la biblioteca como alternativa.
  fondoIA?: { piezaId: string; mensaje: string; descripcion: string; fondos: string[] } | null;
  trabajando: boolean;
  error: string | null;
}

// `opciones` reemplaza el pedido al servidor y el guardado (lo usa la muestra interna, que no escribe nada).
export function useCambio(opciones?: {
  pedir?: (estudio: Estudio, pieza: Pieza, pedido: string) => Promise<RespuestaAjuste>;
  guardar?: (pieza: Pieza) => void;
}) {
  const { estudio, guardarPieza, guardarEstudio, real } = useEstudio();
  const [estado, setEstado] = useState<EstadoCambio>({ propuesta: null, aclaracion: null, trabajando: false, error: null });
  const [creando, setCreando] = useState(false);
  const [errorFondo, setErrorFondo] = useState<string | null>(null);
  // Cuántos fondos con IA le quedan en el mes; se sabe recién después del primero que crea.
  const [quedan, setQuedan] = useState<number | null>(null);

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
      if (r.tipo === "fondoIA") {
        setErrorFondo(null);
        setEstado({ propuesta: null, aclaracion: null, fondoIA: { piezaId: pieza.id, mensaje: r.mensaje, descripcion: r.descripcion, fondos: r.fondos }, trabajando: false, error: null });
        return true;
      }
      if (r.tipo === "rehacer") {
        setEstado({ propuesta: null, aclaracion: { piezaId: pieza.id, mensaje: "Para rehacerla entera, usá «Corregir con el asistente» en Aprobación." }, trabajando: false, error: null });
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
    else {
      guardarPieza(guardada, "cambios", p.pedido);
      // Si la marca repite el mismo tipo de pedido, Posty lo aprende como preferencia (la muestra interna no guarda nada).
      const aprendida = estudio ? aprenderDelPedido(estudio, p.pedido) : null;
      if (aprendida) guardarEstudio(aprendida);
    }
    setEstado({ propuesta: null, aclaracion: null, trabajando: false, error: null });
    return guardada;
  }

  function descartar() {
    setEstado((e) => ({ ...e, propuesta: null }));
  }

  // Crea el fondo con IA y lo aplica a la pieza (con el texto ya ajustado para que se lea). Devuelve true si quedó aplicado.
  async function crearFondo(pieza: Pieza, descripcion: string): Promise<boolean> {
    if (!estudio || creando) return false;
    if (!real) {
      setErrorFondo("El fondo con IA está disponible con tu cuenta.");
      return false;
    }
    setCreando(true);
    setErrorFondo(null);
    try {
      const r = await crearFondoIA(estudio.id, pieza.id, pieza.formato, descripcion, {
        rubro: estudio.rubro ?? "",
        colores: [estudio.colores.primario, estudio.colores.secundario, estudio.colores.acento],
      });
      if (!r.ok) {
        setErrorFondo(r.motivo === "tope" ? `${r.aviso || "Llegaste al tope de fondos con IA de este mes."} Podés elegir un fondo de la biblioteca.` : r.aviso);
        return false;
      }
      setQuedan(Math.max(0, r.fondo.tope - r.fondo.usados));
      const contenido = await contenidoConFondoIA(pieza, estudio, r.fondo);
      const guardada: Pieza = { ...pieza, contenido };
      if (opciones?.guardar) opciones.guardar(guardada);
      else guardarPieza(guardada, "editada", "Fondo creado con IA");
      setEstado({ propuesta: null, aclaracion: null, fondoIA: null, trabajando: false, error: null });
      return true;
    } catch {
      setErrorFondo("No pudimos armar el fondo. Probá de nuevo.");
      return false;
    } finally {
      setCreando(false);
    }
  }

  // Alternativa al fondo con IA: propone un fondo de la biblioteca (quita la imagen que tenga la pieza).
  async function probarFondo(pieza: Pieza, id: string): Promise<boolean> {
    if (!estudio || estado.trabajando) return false;
    const nombre = fondoPorId(id)?.nombre ?? id;
    const operaciones = [
      ...(pieza.contenido.imagen ? [{ ruta: "imagen", valor: null, explicito: true }] : []),
      { ruta: "fondo.id", valor: id, explicito: true },
    ];
    const aplicado = await aplicarPatchMedido(pieza, estudio, { operaciones });
    if (!aplicado.ok) {
      setErrorFondo("No pudimos probar ese fondo. La placa no cambió.");
      return false;
    }
    setErrorFondo(null);
    setEstado({
      propuesta: {
        piezaId: pieza.id,
        pedido: `Fondo “${nombre}”`,
        antes: pieza,
        despues: { ...pieza, contenido: aplicado.contenido },
        mensaje: `Probé con el fondo “${nombre}”.`,
        avisos: aplicado.avisos,
      },
      aclaracion: null,
      fondoIA: null,
      trabajando: false,
      error: null,
    });
    return true;
  }

  const limpiar = () => {
    setEstado({ propuesta: null, aclaracion: null, trabajando: false, error: null });
    setErrorFondo(null);
  };

  return { ...estado, pedir, aceptar, descartar, limpiar, crearFondo, probarFondo, creandoFondo: creando, errorFondo, quedan, real };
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

type Cambio = ReturnType<typeof useCambio>;

// Respuesta a un pedido de fondo con IA: botón para crearlo, la descripción editable ("Probar con otra
// descripción") y los fondos de la biblioteca como alternativa. Crear un fondo es una sola llamada que puede
// tardar: mientras tanto se muestra un estado de espera con el texto de lo que se está haciendo.
export function OfertaFondoIA({ cambio, pieza }: { cambio: Cambio; pieza: Pieza }) {
  const oferta = cambio.fondoIA;
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  if (!oferta || oferta.piezaId !== pieza.id) return null;

  const descripcion = editando ? texto.trim() : oferta.descripcion;
  const restantes = cambio.quedan === null ? "" : ` (te quedan ${cambio.quedan} este mes)`;

  async function crear() {
    if (!descripcion) return;
    if (await cambio.crearFondo(pieza, descripcion)) setEditando(false);
  }

  return (
    <div className="mt-2.5 rounded-2xl border border-linea bg-panel p-3.5" data-fondo-ia>
      <p className="text-sm">{oferta.mensaje}</p>
      {editando ? (
        <label className="mt-2.5 block">
          <span className="mb-1.5 block text-xs text-suave">Contá cómo querés el fondo</span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value.slice(0, 300))}
            rows={2}
            disabled={cambio.creandoFondo}
            placeholder="Ej.: un escritorio de madera con luz de mañana"
            className="w-full resize-none rounded-xl border border-linea bg-fondo px-3 py-2 text-sm"
          />
        </label>
      ) : (
        <p className="mt-2 rounded-xl bg-realce px-3 py-2 text-[13px] leading-snug">{oferta.descripcion}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Boton variante="primario" onClick={() => void crear()} disabled={cambio.creandoFondo || !descripcion}>
          <Icono nombre="foto" className="size-4" />
          {`Crear fondo con IA${restantes}`}
        </Boton>
        <Boton
          onClick={() => {
            setTexto(editando ? "" : oferta.descripcion);
            setEditando(!editando);
          }}
          disabled={cambio.creandoFondo}
        >
          {editando ? "Usar la descripción de antes" : "Probar con otra descripción"}
        </Boton>
      </div>
      {cambio.creandoFondo && (
        <p className="mt-2.5 flex items-center gap-2 text-sm text-suave" role="status">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-coral" />
          Creando el fondo… y revisándolo. Puede tardar un minuto.
        </p>
      )}
      {cambio.errorFondo && (
        <p role="alert" className="mt-2.5 text-sm text-red-600">
          {cambio.errorFondo}
        </p>
      )}
      {oferta.fondos.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-suave">O elegí uno de la biblioteca</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {oferta.fondos.map((id) => (
              <Boton key={id} onClick={() => void cambio.probarFondo(pieza, id)} disabled={cambio.creandoFondo}>
                {fondoPorId(id)?.nombre ?? id}
              </Boton>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
