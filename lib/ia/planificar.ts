import { z } from "zod";
import { describirContexto, type ContextoMes } from "@/lib/contexto-mes";
import { fechaCorta } from "@/lib/fechas";
import type { Recuerdo } from "@/lib/memoria";
import { encuadrar, MAX_ENFOQUE, MAX_TEMA, type Idea } from "@/lib/propuesta";
import { FORMATOS } from "@/lib/tipos";
import { OFICIO } from "./generarTexto";
import { iaDisponible, motivoDeError, pedirJSON, usoDeError, type Avance, type Uso } from "./openrouter";
import { describirMemoria, describirPerfil, reglasDe } from "./perfil";
import type { Mensaje, Perfil } from "./tipos";

// Arma o ajusta la propuesta del mes: qué publicaciones salen, en qué fecha, en qué formato y con
// qué enfoque. No redacta las piezas: eso pasa después, cuando la marca aprueba la propuesta.

export interface PedidoPropuesta {
  estudio: Perfil;
  mes: string; // AAAA-MM
  desde: string; // primera fecha que se puede usar
  ideas: Idea[];
  // Lo que pide la persona. Sin instrucción, se arma la primera propuesta a partir de las ideas base.
  instruccion?: string;
  // Mensajes anteriores de esta misma propuesta, para entender pedidos como "ese no, el otro".
  charla?: Mensaje[];
  contextoMes?: ContextoMes;
  memoria: Recuerdo[];
}

// Idea de reserva: tema y enfoque para cambiar por uno de la propuesta («Más ideas»). No tiene fecha ni formato propios.
export interface Reserva {
  tema: string;
  enfoque: string;
  area: string;
}

export interface RespuestaPropuesta {
  ideas: Idea[];
  reservas?: Reserva[];
  mensaje: string;
  sugerencias: string[];
  origen: "claude" | "ejemplo";
  aviso?: string;
  // Lo que gastó la llamada (solo para el registro del servidor).
  uso?: Uso;
}

const EsquemaPropuesta = z.object({
  mensaje: z.string(),
  ideas: z.array(
    z.object({
      id: z.string(),
      fecha: z.string(),
      formato: z.enum(["post", "carrusel", "reel"]),
      tema: z.string(),
      enfoque: z.string(),
      area: z.string(),
    }),
  ),
  sugerencias: z.array(z.string()),
  // Hasta 4 ideas de reserva, con un ancla distinta a las del mes.
  reservas: z.array(z.object({ tema: z.string(), enfoque: z.string(), area: z.string() })),
});

// Instrucciones fijas de la propuesta (con __MES__ y __DESDE__ por completar). Se exportan para versionarlas.
export const INSTRUCCIONES_PLANIFICAR = `Tu tarea ahora
Estás armando con la marca la propuesta de contenido del mes, antes de redactar las piezas. Cada idea es una publicación (post o carrusel) o el reel del mes, con su fecha, su tema, su área y un enfoque.
- El enfoque es una sola oración concreta que dice qué va a contar la pieza y desde qué ángulo. Nada genérico como "hablar sobre el tema".
- Cada enfoque nombra su ANCLA: un servicio, un proceso propio, la zona, un diferencial o una frase de la marca tal como figuran en el perfil (por ejemplo: «Cómo elegimos el tostado de cada semana y qué cambia en tu taza — ancla: tostamos nosotros cada semana»). Escribilo al final como «— ancla: …».
- Dentro del mes, ninguna ancla ni ningún ángulo se repite. Ángulos posibles: cómo lo hacemos, error que vemos seguido, pregunta que nos hacen, mito, comparación entre dos opciones propias, detrás de escena, novedad, invitación.
- Un tema ya publicado en las piezas anteriores no se repite tal cual. Si el tema tentativo ya salió, cambialo por otro del perfil o tomá un aspecto que no se haya tocado.
- Un post es una sola imagen con una idea clara; un carrusel desarrolla varios pasos o puntos; el reel es un video corto que tiene que enganchar en los primeros segundos.
- El mes tiene que estar equilibrado: temas variados, sin repetir el ángulo de piezas anteriores, mezclando contenido que educa, que muestra a la marca y que invita a consultar o comprar, según lo que quiere lograr este mes.
- Lo que la marca contó del mes (novedades, fechas, promociones) va primero y en fechas que tengan sentido: una promoción antes de que termine, un aviso de cierre antes del cierre.
- Si lo que la marca contó del mes incluye un lanzamiento, una apertura o una novedad importante, armá esas piezas como un arco en este orden de fechas: expectativa (se viene algo), presentación, cómo funciona, objeciones y preguntas frecuentes, invitación a actuar. Sin novedad, no fuerces el arco.
- Además de las ideas del mes, devolvé hasta 4 "reservas": ideas de reserva (tema, enfoque y área) con un ancla distinta a las del mes, por si la marca quiere cambiar alguna. Si el perfil trae ideas que salieron de su sitio web, usalas. Sin material suficiente, devolvé menos o ninguna.
- Respetá los temas prohibidos y las reglas de cumplimiento del rubro.
- No inventes datos, precios, promociones ni fechas que la marca no haya contado.

Reglas de la propuesta (si no las cumplís, el cambio se descarta)
- Devolvé siempre la propuesta completa, con los mismos "id". No inventes ideas nuevas: la cantidad la fija el plan de la marca.
- Solo podés sacar una idea si la persona lo pide explícitamente; si pide "cambiar" una, cambiala en lugar de sacarla.
- Fechas en formato AAAA-MM-DD, dentro del mes __MES__ y desde el __DESDE__.
- Una publicación puede pasar de post a carrusel o al revés; el reel sigue siendo reel.
- "area" tiene que ser una de las áreas o servicios del perfil, escrita igual.
- Si la persona pide algo que no se puede (sumar más piezas que las del plan, un tema prohibido), explicale por qué en el mensaje y proponé una alternativa.

En "mensaje" contale en una o dos oraciones, con el trato de la marca, qué armaste o qué cambiaste. En "sugerencias" proponé hasta 4 pedidos cortos que la persona podría hacerte a continuación sobre esta propuesta, escritos como los escribiría ella (por ejemplo: "Más contenido de promoción", "Pasá los carruseles a los martes").`;

function sistema(p: PedidoPropuesta) {
  return `${OFICIO}

${INSTRUCCIONES_PLANIFICAR.replace("__MES__", p.mes).replace("__DESDE__", p.desde)}

Reglas de cumplimiento del rubro
${reglasDe(p.estudio.rubro)}

Perfil de la marca
${describirPerfil(p.estudio)}

${describirMemoria(p.memoria, p.mes)}`;
}

function describirIdeas(ideas: Idea[]) {
  return ideas
    .map((i) => `- id ${i.id} · ${i.fecha} (${fechaCorta(i.fecha)}) · ${FORMATOS[i.formato].toLowerCase()} · área: ${i.area} · tema: ${i.tema}${i.enfoque ? ` · enfoque: ${i.enfoque}` : ""}`)
    .join("\n");
}

function pedido(p: PedidoPropuesta) {
  const partes: string[] = [];
  if (p.contextoMes) {
    partes.push(`Lo que la marca te cuenta de este mes:\n${describirContexto(p.contextoMes)}`);
  }
  if (p.instruccion) {
    const antes = (p.charla ?? [])
      .slice(-8)
      .map((m) => `${m.rol === "usuario" ? "Marca" : "Vos"}: ${m.texto}`)
      .join("\n");
    if (antes) partes.push(`Lo que hablaron antes sobre esta propuesta:\n${antes}`);
    partes.push(`Propuesta actual:\n${describirIdeas(p.ideas)}`);
    partes.push(`La marca te pide: ${p.instruccion}`);
  } else {
    partes.push(
      `Este es el esqueleto del mes según el plan (fechas y formatos ya ubicados, con temas tentativos tomados del perfil):\n${describirIdeas(p.ideas)}`,
    );
    partes.push(
      "Armá la primera propuesta: elegí para cada idea el mejor tema y un enfoque concreto. Podés cambiar los temas tentativos, el formato de las publicaciones y mover fechas si eso mejora el mes.",
    );
  }
  return partes.join("\n\n");
}

function deEjemplo(p: PedidoPropuesta): RespuestaPropuesta {
  return p.instruccion
    ? {
        ideas: p.ideas,
        mensaje: "En la demostración no puedo cambiar la propuesta con mensajes. Podés editar cada idea a mano.",
        sugerencias: [],
        origen: "ejemplo",
      }
    : {
        ideas: p.ideas,
        mensaje: "Esta es la propuesta del mes con los temas de tu perfil. Revisala y cambiá lo que quieras antes de armar las piezas.",
        sugerencias: [],
        origen: "ejemplo",
      };
}

// "conIA" en falso: demostración sin sesión; se responde con la propuesta base, sin costo.
// Reservas que sirven: con tema y enfoque dentro de su tope, de un área del perfil y que no repitan un tema ya en la propuesta.
export function reservasValidas(reservas: Reserva[], ideas: Idea[], areas: string[]): Reserva[] {
  const clave = (t: string) => t.trim().toLowerCase();
  const usados = new Set(ideas.map((i) => clave(i.tema)));
  const salida: Reserva[] = [];
  for (const r of reservas) {
    const area = areas.find((a) => clave(a) === clave(r.area));
    const tema = r.tema.trim().slice(0, MAX_TEMA);
    const enfoque = r.enfoque.trim().slice(0, MAX_ENFOQUE);
    if (!area || !tema || !enfoque || usados.has(clave(tema))) continue;
    usados.add(clave(tema));
    salida.push({ tema, enfoque, area });
    if (salida.length === 4) break;
  }
  return salida;
}

export async function planificar(p: PedidoPropuesta, conIA = true, alAvanzar?: (avance: Avance) => void): Promise<RespuestaPropuesta> {
  if (!conIA || !iaDisponible()) return deEjemplo(p);
  try {
    const { dato: salida, uso } = await pedirJSON({
      sistema: sistema(p),
      mensajes: [{ role: "user", content: pedido(p) }],
      esquema: EsquemaPropuesta,
      nombre: "propuesta",
      maxTokens: 5000,
      etapa: p.instruccion ? "ajustando la propuesta" : "pensando tus temas y fechas",
      alAvanzar,
    });
    if (!salida) {
      return {
        ...deEjemplo(p),
        mensaje: "No pude hacer ese cambio. ¿Probamos pidiéndolo de otra forma?",
        origen: "claude",
        uso,
      };
    }
    const ideas = encuadrar(p.ideas, salida.ideas, {
      mes: p.mes,
      desde: p.desde,
      areas: p.estudio.areas,
      quitar: Boolean(p.instruccion),
    });
    return {
      // Nunca se queda vacía por un error de la IA: si sacó todo, se conserva la anterior.
      ideas: ideas.length > 0 ? ideas : p.ideas,
      mensaje: salida.mensaje,
      sugerencias: salida.sugerencias.slice(0, 4),
      reservas: reservasValidas(salida.reservas, ideas, p.estudio.areas),
      origen: "claude",
      uso,
    };
  } catch (error) {
    console.error("[planificar]", error);
    return { ...deEjemplo(p), aviso: `${motivoDeError(error)} Probá de nuevo en un momento.`, uso: usoDeError(error) };
  }
}
