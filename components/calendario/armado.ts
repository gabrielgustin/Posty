"use client";

import { useEffect, useRef, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import type { ContextoMes } from "@/lib/contexto-mes";
import { pedirContenido } from "@/lib/ia/cliente";
import { generarMedio, ordenarFotosIA } from "@/lib/medios";
import { memoriaDe } from "@/lib/memoria";
import { horarioSugerido } from "@/lib/piezas";
import { historiaDelPlan, type HistoriaPlan, type Idea } from "@/lib/propuesta";
import { nuevoId } from "@/lib/texto";
import { PLANES, type Formato, type Pieza } from "@/lib/tipos";

// Paso 3 de "Completar el mes": arma una por una las piezas de la propuesta aprobada (primero las
// publicaciones y el reel con el enfoque acordado, después las historias que las acompañan) y, si la
// marca lo pidió, les crea un fondo con IA. Vive en el calendario y no en la ventana: si la persona la
// cierra, el armado sigue.

export type Tarea = { clave: string } & ({ tipo: "idea"; idea: Idea } | { tipo: "historia"; historia: HistoriaPlan });

export interface Fondos {
  total: number;
  hechos: number;
  // Piezas que todavía esperan su fondo (para mostrarlo en la tira y en la vista).
  pendientes: string[];
  // Un fondo que no se pudo hacer o un tope alcanzado: la pieza queda con el fondo de la marca.
  aviso: string | null;
}

export interface Armado {
  tareas: Tarea[];
  // Pieza armada para cada tarea (por clave).
  hechas: Record<string, string>;
  fondos: Fondos;
  enCurso: boolean;
  error: string | null;
}

const SIN_FONDOS: Fondos = { total: 0, hechos: 0, pendientes: [], aviso: null };
const VACIO: Armado = { tareas: [], hechas: {}, fondos: SIN_FONDOS, enCurso: false, error: null };

export interface Opciones {
  usarFotos: boolean;
  // Crear con IA el fondo de las portadas que no llevan una foto propia.
  usarFondos: boolean;
}

interface Corrida extends Opciones {
  contexto: ContextoMes | undefined;
}

const CONCURRENCIA_FONDOS = 2;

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

  function actualizarFondos(cambio: Partial<Fondos>) {
    actualizar({ fondos: { ...estado.current.fondos, ...cambio } });
  }

  // Pone la imagen en la pieza tal como está ahora (la persona pudo haberla tocado mientras tanto).
  function ponerImagen(id: string, url: string, detalle: string) {
    const viva = piezasVivas.current.find((p) => p.id === id);
    if (!viva || viva.contenido.imagen) return;
    guardarPieza({ ...viva, contenido: { ...viva.contenido, imagen: url } }, "editada", detalle);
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
          const r = await pedirContenido(actual, {
            tema: idea.tema,
            formato: idea.formato,
            area: idea.area,
            enfoque: idea.enfoque || undefined,
            memoria: memoriaDe(locales),
            contextoMes: datos.contexto,
          });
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
        if (nueva) {
          guardarPieza(nueva, "planificada");
          locales.push(nueva);
        }
        // Una historia sin publicación de base se da por resuelta para no trabar el resto.
        actualizar({ hechas: { ...estado.current.hechas, [tarea.clave]: nueva?.id ?? "" } });
      }
    } catch {
      actualizar({
        enCurso: false,
        error: "Se cortó la conexión mientras armábamos tus piezas. Lo que ya estaba quedó guardado.",
      });
      return;
    }

    // Fondos con IA para las portadas que no llevan una foto propia: publicaciones y reel.
    // Las historias reutilizan el fondo de la publicación a la que acompañan.
    if (datos.usarFondos && PLANES[actual.plan].fotosPropias) {
      const hechas = estado.current.hechas;
      const objetivos = estado.current.tareas
        .filter((t): t is Tarea & { tipo: "idea" } => t.tipo === "idea")
        .map((t) => ({ idea: t.idea, id: hechas[t.clave] }))
        .filter(({ id }) => id && !piezasVivas.current.find((p) => p.id === id)?.contenido.imagen && !locales.find((p) => p.id === id)?.contenido.imagen);
      if (objetivos.length > 0) {
        actualizarFondos({ total: objetivos.length, hechos: 0, pendientes: objetivos.map((o) => o.id), aviso: null });
        let siguiente = 0;
        let detenido = false;

        const hijas = (ideaId: string) =>
          estado.current.tareas
            .filter((t): t is Tarea & { tipo: "historia" } => t.tipo === "historia" && t.historia.base.id === ideaId)
            .map((t) => hechas[t.clave])
            .filter(Boolean);

        async function trabajador() {
          while (!detenido) {
            const mio = objetivos[siguiente++];
            if (!mio) return;
            const formato: Formato = mio.idea.formato === "reel" ? "reel" : "post";
            const pedir = () =>
              generarMedio({
                cuentaId: actual!.id,
                tipo: "imagen",
                tema: mio.idea.tema,
                formato,
                rubro: actual!.rubro,
                colores: actual!.colores,
              });
            // Si la imagen trae letras o personas se vuelve a pedir una sola vez.
            let r = await pedir();
            if (!r.ok && r.motivo === "rechazada") r = await pedir();
            if (r.ok) {
              ponerImagen(mio.id, r.url, "Fondo creado con IA");
              for (const hija of hijas(mio.idea.id)) ponerImagen(hija, r.url, "Fondo de la publicación");
            } else if (r.motivo === "tope" || !r.aviso) {
              detenido = true;
              actualizarFondos({ aviso: r.aviso || "No pudimos crear los fondos." });
            }
            const pendientes = estado.current.fondos.pendientes.filter((id) => id !== mio.id);
            actualizarFondos({ hechos: estado.current.fondos.hechos + 1, pendientes });
          }
        }

        await Promise.all(Array.from({ length: CONCURRENCIA_FONDOS }, trabajador));
        const sinFondo = estado.current.fondos.pendientes.length;
        actualizarFondos({
          pendientes: [],
          aviso:
            estado.current.fondos.aviso ??
            (sinFondo > 0 ? "Algunas portadas quedaron con el fondo de tu marca." : null),
        });
      }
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
