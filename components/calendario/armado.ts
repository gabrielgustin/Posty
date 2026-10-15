"use client";

import { useEffect, useRef, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import type { ContextoMes } from "@/lib/contexto-mes";
import { pedirContenido } from "@/lib/ia/cliente";
import { memoriaDe } from "@/lib/memoria";
import { horarioSugerido } from "@/lib/piezas";
import { historiaDelPlan, type HistoriaPlan, type Idea } from "@/lib/propuesta";
import { nuevoId } from "@/lib/texto";
import { PLANES, type Formato, type Pieza } from "@/lib/tipos";

// Paso 3 de "Completar el mes": arma una por una las piezas de la propuesta aprobada (primero las
// publicaciones y el reel con el enfoque acordado, después las historias que las acompañan).
// Vive en el calendario y no en la ventana: si la persona la cierra, el armado sigue.

export type Tarea = { clave: string } & ({ tipo: "idea"; idea: Idea } | { tipo: "historia"; historia: HistoriaPlan });

export interface Armado {
  tareas: Tarea[];
  // Pieza armada para cada tarea (por clave).
  hechas: Record<string, string>;
  enCurso: boolean;
  error: string | null;
}

const VACIO: Armado = { tareas: [], hechas: {}, enCurso: false, error: null };

interface Corrida {
  contexto: ContextoMes | undefined;
  usarFotos: boolean;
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
    let siguienteFoto = locales.filter((p) => p.contenido.imagen).length;
    const conFoto = (c: Pieza["contenido"]): Pieza["contenido"] =>
      fotos.length > 0 ? { ...c, imagen: fotos[siguienteFoto++ % fotos.length].src } : c;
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
          const r = await pedirContenido(actual, {
            tema: idea.tema,
            formato: idea.formato,
            area: idea.area,
            enfoque: idea.enfoque || undefined,
            memoria: memoriaDe(locales),
            contextoMes: datos.contexto,
          });
          nueva = { ...base(idea.fecha, idea.formato), area: idea.area, tema: idea.tema, contenido: conFoto(r.contenido) };
        } else {
          const { historia } = tarea;
          // La publicación de base puede ser una recién armada (por su idea) o una que ya estaba en el mes.
          const idArmada = estado.current.hechas[`idea-${historia.base.id}`];
          const publicacion = locales.find((p) => p.id === (idArmada ?? historia.base.id));
          const derivada = publicacion ? historiaDelPlan(actual, publicacion, historia, locales) : null;
          if (derivada) {
            nueva = {
              ...base(historia.fecha, "historia"),
              area: derivada.area,
              tema: derivada.tema,
              contenido: conFoto(derivada.contenido),
            };
          }
        }
        if (nueva) {
          guardarPieza(nueva, "planificada");
          locales.push(nueva);
        }
        // Una historia sin publicación de base se da por resuelta para no trabar el resto.
        actualizar({ hechas: { ...estado.current.hechas, [tarea.clave]: nueva?.id ?? "" } });
      }
      actualizar({ enCurso: false });
    } catch {
      actualizar({
        enCurso: false,
        error: "Se cortó la conexión mientras armábamos tus piezas. Lo que ya estaba quedó guardado.",
      });
    }
  }

  function iniciar(ideas: Idea[], historias: HistoriaPlan[], contexto: ContextoMes | undefined, usarFotos: boolean) {
    if (estado.current.enCurso) return;
    corrida.current = { contexto, usarFotos };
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
