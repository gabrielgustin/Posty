"use client";

import { useEffect, useRef, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import type { ContextoMes } from "@/lib/contexto-mes";
import { pedirContenido } from "@/lib/ia/cliente";
import { contenidoConFondoIA, disenoNuevo, fondosDelMes } from "@/lib/fondos/diseno";
import type { PreferenciaFondo } from "@/lib/fondos/elegir";
import type { Categoria } from "@/lib/fondos/tipos";
import { crearFondoIA, ordenarFotosIA } from "@/lib/medios";
import { memoriaDe } from "@/lib/memoria";
import { horarioSugerido, quedanFondosIA } from "@/lib/piezas";
import { historiaDelPlan, type HistoriaPlan, type Idea } from "@/lib/propuesta";
import { nuevoId } from "@/lib/texto";
import { PLANES, type Formato, type ModoPlacas, type Pieza } from "@/lib/tipos";

// Cuántos fondos únicos con IA pone Posty solo por mes en el plan Imparable (≈ USD 0,005 cada uno).
export const MAX_FONDOS_IA_MES = 4;

// Qué pedirle al generador de imágenes según el estilo de fondo que eligió la IA para la pieza (sin objetos con escritura).
const AMBIENTE_DEL_ESTILO: Record<string, string> = {
  minimalista: "formas suaves y mucho espacio vacío, con un degradé sutil",
  vibrante: "manchas de color amplias y luminosas, con energía",
  elegante: "una textura sutil de tela o mármol con luz cálida",
  organico: "formas orgánicas suaves, como hojas o piedras desenfocadas",
  geometrico: "planos y formas geométricas simples, con sombras suaves",
  textura: "una textura de yeso o lino muy suave, sin dibujos",
};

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
  // Avisos que no frenan el armado (por ejemplo, fondos con IA que no salieron).
  aviso: string | null;
}

const VACIO: Armado = { tareas: [], hechas: {}, progreso: null, enCurso: false, error: null, aviso: null };

export interface Opciones {
  usarFotos: boolean;
  // Cómo van las placas (paso "¿Cómo querés tus placas?"). Sin valor, fondos de diseño que elige Posty.
  modo?: ModoPlacas;
  categoria?: Categoria;
  // Modo ahorro de IA: se manda al servidor en cada pedido de texto.
  ahorro?: boolean;
}

// Los fondos con IA solo van en las publicaciones (post, carrusel y reel), no en las historias.
const esPublicacion = (formato: Formato) => formato !== "historia";

interface Corrida extends Opciones {
  contexto: ContextoMes | undefined;
}

export function useArmadoDelMes(alAvisar?: (aviso: string) => void) {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const [armado, setArmado] = useState<Armado>(VACIO);
  const corrida = useRef<Corrida | null>(null);
  // Copia viva de lo armado, para que el bucle no dependa del render.
  const estado = useRef<Armado>(VACIO);
  const alAvisarVivo = useRef(alAvisar);
  useEffect(() => {
    alAvisarVivo.current = alAvisar;
  }, [alAvisar]);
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
    const modo = datos.modo ?? (datos.usarFotos ? "fotos" : "diseno");
    const fotos = modo === "fotos" && PLANES[actual.plan].fotosPropias ? (actual.fotos ?? []) : [];
    const preferencia: PreferenciaFondo | undefined =
      modo === "liso" ? { liso: true } : modo === "diseno" && datos.categoria ? { categoria: datos.categoria } : undefined;
    // Fondos únicos con IA: ya no se eligen aparte. Dentro de «Fondos de diseño», en el plan Imparable, Posty pone uno solo en
    // las publicaciones especiales (las que marca la IA) y en las portadas de carrusel, hasta MAX_FONDOS_IA_MES por mes.
    const conIA = modo === "diseno" && PLANES[actual.plan].fotosPropias;
    const pedidosIA = new Set<string>(); // ids de piezas a las que ya se les pidió fondo con IA en esta corrida
    const cupoIA = (mes: string) => quedanFondosIA(locales, pedidosIA, mes, MAX_FONDOS_IA_MES);
    const memoriaMax = datos.ahorro ? 20 : 80;
    // Fondos con IA: se piden de a uno, en cola, mientras el texto de las demás piezas sigue armándose.
    let cola: Promise<void> = Promise.resolve();
    let sinIA = false; // tope alcanzado o servicio no disponible: no se insiste

    function fondoConIA(pieza: Pieza) {
      cola = cola.then(async () => {
        if (sinIA) return;
        try {
          // No se manda el tema: palabras como «contrato» hacían que dibujara papeles con texto. Va un ambiente según el estilo.
          const r = await crearFondoIA(actual!.id, pieza.id, pieza.formato, AMBIENTE_DEL_ESTILO[pieza.contenido.estiloFondo ?? ""] ?? AMBIENTE_DEL_ESTILO.minimalista, {
            rubro: actual!.rubro ?? "",
            colores: [actual!.colores.primario, actual!.colores.secundario, actual!.colores.acento],
          });
          if (!r.ok) {
            if (r.motivo === "tope" || r.motivo === "no-disponible") {
              sinIA = true;
            }
            return;
          }
          // Se parte de la pieza como está ahora (la persona pudo tocarla mientras tanto).
          const viva = piezasVivas.current.find((p) => p.id === pieza.id) ?? pieza;
          const contenido = await contenidoConFondoIA(viva, actual!, r.fondo);
          const conFondo = { ...viva, contenido };
          guardarPieza(conFondo, "editada", "Fondo creado con IA");
          const i = locales.findIndex((p) => p.id === pieza.id);
          if (i >= 0) locales[i] = conFondo;
        } catch {
          // sin fondo con IA: queda el de diseño
        }
      });
    }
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
              mes: idea.fecha.slice(0, 7),
              memoria: memoriaDe(locales).slice(0, memoriaMax),
              ahorro: datos.ahorro || undefined,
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
            contenido: { ...r.contenido, ...(imagen ? { imagen } : {}), ...(r.meta ? { meta: r.meta } : {}) },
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
          // Sin estilo elegido a mano, manda el que la IA sugirió para esta pieza (si sugirió uno).
          const estilo = nueva.contenido.estiloFondo as Categoria | undefined;
          const diseno = await disenoNuevo(nueva, actual, fondosDelMes(locales, nueva.fecha), preferencia ?? (estilo ? { categoria: estilo } : undefined));
          if (diseno) nueva = { ...nueva, contenido: { ...nueva.contenido, diseno } };
        }
        if (nueva) {
          guardarPieza(nueva, "planificada");
          locales.push(nueva);
          const mes = nueva.fecha.slice(0, 7);
          if (conIA && esPublicacion(nueva.formato) && !nueva.contenido.imagen && (nueva.contenido.imagenUnica || nueva.formato === "carrusel") && cupoIA(mes)) {
            pedidosIA.add(nueva.id);
            fondoConIA(nueva);
          }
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

    // Los fondos con IA se terminan de pedir antes de dar el armado por cerrado.
    await cola;
    // Son un extra que pone Posty solo: si alguno no sale, la pieza queda con su fondo de diseño y no hace falta avisar.
    actualizar({ enCurso: false, aviso: null });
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
