"use client";

import { useEffect, useRef, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import type { ContextoMes } from "@/lib/contexto-mes";
import { pedirContenido } from "@/lib/ia/cliente";
import { disenoNuevo, fondosDelMes } from "@/lib/fondos/diseno";
import { ordenarFotosIA } from "@/lib/medios";
import { memoriaDe } from "@/lib/memoria";
import { horarioSugerido } from "@/lib/piezas";
import { historiaDelPlan, type HistoriaPlan, type Idea } from "@/lib/propuesta";
import { nuevoId } from "@/lib/texto";
import { PLANES, type Formato, type Pieza } from "@/lib/tipos";

// Paso 3 de "Completar el mes": arma una por una las piezas de la propuesta aprobada (primero las
// publicaciones y el reel con el enfoque acordado, después las historias que las acompañan). Vive en el
// calendario y no en la ventana: si la persona la cierra, el armado sigue.

export type Tarea = { clave: string } & ({ tipo: "idea"; idea: Idea } | { tipo: "historia"; historia: HistoriaPlan });

// Lo que la IA va avanzando en la pieza que está escribiendo.
export interface ProgresoPieza {
  tema: string;
  formato: Formato;
  etapa: string;
  tokens: number;
  segundos: number;
}

// Tokens que se espera que escriba la IA por pieza, para calcular el porcentaje.
export const TOKENS_POR_FORMATO: Record<Formato, number> = { post: 800, carrusel: 1300, historia: 600, reel: 900 };

export interface Armado {
  tareas: Tarea[];
  // Pieza armada para cada tarea (por clave).
  hechas: Record<string, string>;
  progreso: ProgresoPieza | null;
  enCurso: boolean;
  error: string | null;
}

const VACIO: Armado = { tareas: [], hechas: {}, progreso: null, enCurso: false, error: null };

export interface Opciones {
  usarFotos: boolean;
}

interface Corrida extends Opciones {
  contexto: ContextoMes | undefined;
}

export function useArmadoDelMes() {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const [armado, setArmado] = useState<Armado>(VACIO);
  const corrida = useRef<Corrida | null>(null);
  // Copia viva de lo armado, para que el bucle no dependa del render.
  const estado = useRef<Armado>(VACIO);
  const piezasVivas = useRef(piezas);
  useEffect(() => {
    piezasVivas.current = piezas;
  }, [piezas]);

  function actualizar(cambio: Partial<Armado>) {
    estado.current = { ...estado.current, ...cambio };
    setArmado(estado.current);
  }

  async function correr() {
    const actual = estudio;
    const datos = corrida.current;
    if (!actual || !datos || estado.current.enCurso) return;
    actualizar({ enCurso: true, error: null });
    const locales = [...piezasVivas.current];
    const fotos = datos.usarFotos && PLANES[actual.plan].fotosPropias ? (actual.fotos ?? []) : [];
    const usos = new Map<string, number>();
    const ultimas: string[] = [];
    let siguienteFoto = locales.filter((p) => p.contenido.imagen).length;

    // La foto que mejor acompaña al tema (según lo que muestra cada una); sin descripciones, por turno.
    // Nunca repite una de las dos últimas si hay otra disponible.
    async function elegirFoto(tema: string) {
      if (fotos.length === 0) return undefined;
      let orden = fotos.map((f) => f.id);
      if (fotos.length > 1 && fotos.some((f) => f.descripcion)) {
        const r = await ordenarFotosIA(
          actual!.id,
          tema,
          fotos.map((f) => ({ id: f.id, descripcion: f.descripcion ?? "" })),
        );
        if (r) orden = r;
      } else {
        const giro = siguienteFoto++ % fotos.length;
        orden = [...orden.slice(giro), ...orden.slice(0, giro)];
      }
      const libres = orden.filter((id) => !ultimas.slice(-2).includes(id));
      const id = (libres.length > 0 ? libres : orden)[0];
      usos.set(id, (usos.get(id) ?? 0) + 1);
      ultimas.push(id);
      return fotos.find((f) => f.id === id)?.src;
    }

    const base = (fecha: string, formato: Formato) => ({
      id: nuevoId("p"),
      estudioId: actual.id,
      formato,
      fecha,
      hora: horarioSugerido(formato, fecha).hora,
      estado: "pendiente" as const,
      version: 1,
      actualizada: new Date().toISOString(),
    });

    try {
      for (const tarea of estado.current.tareas) {
        if (estado.current.hechas[tarea.clave]) continue;
        let nueva: Pieza | null = null;
        if (tarea.tipo === "idea") {
          const { idea } = tarea;
          actualizar({ progreso: { tema: idea.tema, formato: idea.formato, etapa: "conectando", tokens: 0, segundos: 0 } });
          const r = await pedirContenido(
            actual,
            {
              tema: idea.tema,
              formato: idea.formato,
              area: idea.area,
              enfoque: idea.enfoque || undefined,
              memoria: memoriaDe(locales),
              contextoMes: datos.contexto,
            },
            (a) => actualizar({ progreso: { tema: idea.tema, formato: idea.formato, etapa: a.etapa, tokens: a.tokens, segundos: a.segundos } }),
          );
          actualizar({ progreso: null });
          const imagen = await elegirFoto(idea.tema);
          nueva = {
            ...base(idea.fecha, idea.formato),
            area: idea.area,
            tema: idea.tema,
            contenido: imagen ? { ...r.contenido, imagen } : r.contenido,
          };
        } else {
          const { historia } = tarea;
          // La publicación de base puede ser una recién armada (por su idea) o una que ya estaba en el mes.
          const idArmada = estado.current.hechas[`idea-${historia.base.id}`];
          const publicacion = locales.find((p) => p.id === (idArmada ?? historia.base.id));
          const derivada = publicacion ? historiaDelPlan(actual, publicacion, historia, locales) : null;
          if (derivada) {
            const imagen = await elegirFoto(derivada.tema);
            nueva = {
              ...base(historia.fecha, "historia"),
              area: derivada.area,
              tema: derivada.tema,
              contenido: imagen ? { ...derivada.contenido, imagen } : derivada.contenido,
            };
          }
        }
        // Sin foto propia, la pieza lleva un fondo de código elegido para el mes, con el texto ajustado a él.
        if (nueva && !nueva.contenido.imagen) {
          const diseno = await disenoNuevo(nueva, actual, fondosDelMes(locales, nueva.fecha));
          if (diseno) nueva = { ...nueva, contenido: { ...nueva.contenido, diseno } };
        }
        if (nueva) {
          guardarPieza(nueva, "planificada");
          locales.push(nueva);
        }
        // Una historia sin publicación de base se da por resuelta para no trabar el resto.
        actualizar({ hechas: { ...estado.current.hechas, [tarea.clave]: nueva?.id ?? "" } });
      }
    } catch (e) {
      actualizar({
        enCurso: false,
        progreso: null,
        error:
          (e instanceof Error && e.message ? e.message + " " : "") +
          "Lo que ya estaba armado quedó guardado: podés seguir desde donde se cortó.",
      });
      return;
    }

    actualizar({ enCurso: false });
  }

  function iniciar(ideas: Idea[], historias: HistoriaPlan[], contexto: ContextoMes | undefined, opciones: Opciones) {
    if (estado.current.enCurso) return;
    corrida.current = { contexto, ...opciones };
    const tareas: Tarea[] = [
      ...ideas.map((idea): Tarea => ({ clave: `idea-${idea.id}`, tipo: "idea", idea })),
      ...historias.map((historia): Tarea => ({ clave: `historia-${historia.id}`, tipo: "historia", historia })),
    ];
    estado.current = { ...VACIO, tareas };
    setArmado(estado.current);
    void correr();
  }

  function cerrar() {
    if (estado.current.enCurso) return;
    corrida.current = null;
    estado.current = VACIO;
    setArmado(VACIO);
  }

  return { armado, iniciar, reintentar: () => void correr(), cerrar };
}
