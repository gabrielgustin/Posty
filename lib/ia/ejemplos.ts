import estudiosSemilla from "@/data/estudios.json";
import piezasSemilla from "@/data/piezas.json";
import { revisar } from "@/lib/cumplimiento";
import { normalizar, palabrasClave } from "@/lib/texto";
import type { Contenido } from "@/lib/tipos";
import { ACLARACION, MAX_PUNTOS, type Resultado, type Solicitud } from "./tipos";

// Textos prearmados para que la demo funcione sin clave de API.
type Trato = "vos" | "usted";

interface Ejemplo {
  tema: string;
  trato: Trato;
  contenido: Contenido;
}

const EXTRAS: Ejemplo[] = [
  {
    tema: "Indemnización por despido",
    trato: "vos",
    contenido: {
      titulo: "Indemnización por despido: qué se tiene en cuenta",
      bajada: "Los conceptos que suelen integrar la liquidación.",
      puntos: [
        { titulo: "Tu antigüedad", texto: "El tiempo trabajado es uno de los datos centrales del cálculo." },
        { titulo: "Tu remuneración", texto: "Se toma como base el sueldo, con los límites que fija la ley." },
        { titulo: "El preaviso", texto: "Si no te avisaron con anticipación, corresponde un pago que lo sustituye." },
        { titulo: "Aguinaldo y vacaciones", texto: "Se suman las partes proporcionales que no llegaste a cobrar." },
      ],
      cierre: "El cálculo depende de cada situación. Consultá antes de firmar.",
      texto: `La liquidación por despido no es un número único: se arma con varios conceptos, como la antigüedad, la remuneración, el preaviso y los proporcionales de aguinaldo y vacaciones.\n\nEl resultado depende del régimen y del convenio que se aplique en cada situación.\n\n${ACLARACION}`,
      hashtags: ["#DerechoLaboral", "#Despido", "#Indemnización", "#TusDerechos"],
    },
  },
  {
    tema: "Planificación sucesoria",
    trato: "usted",
    contenido: {
      titulo: "Planificación sucesoria",
      bajada: "Herramientas para ordenar el patrimonio en vida.",
      puntos: [
        { titulo: "El testamento", texto: "Permite disponer de una parte de los bienes, dentro de los límites que fija la ley." },
        { titulo: "Las donaciones", texto: "Pueden hacerse en vida, respetando la porción que corresponde a los herederos forzosos." },
        { titulo: "La documentación al día", texto: "Títulos e inscripciones en orden simplifican el trámite posterior." },
        { titulo: "El diálogo familiar", texto: "Anticipar las decisiones suele prevenir conflictos entre herederos." },
      ],
      cierre: "Cada patrimonio requiere un análisis particular.",
      texto: `Planificar la sucesión es ordenar en vida cómo se transmitirá el patrimonio. El testamento y las donaciones son algunas de las herramientas disponibles, siempre dentro de los límites que establece la ley.\n\n${ACLARACION}`,
      hashtags: ["#Sucesiones", "#PlanificaciónSucesoria", "#Herencia", "#DerechoCivil"],
    },
  },
];

const tratoDe = (estilo: string): Trato => (estilo === "formal" ? "usted" : "vos");

// Las piezas de ejemplo que pasan el chequeo de cumplimiento también sirven como banco de textos.
const BANCO: Ejemplo[] = [
  ...EXTRAS,
  ...piezasSemilla
    .filter((p) => revisar(p.contenido).length === 0)
    .map((p) => ({
      tema: p.tema,
      trato: tratoDe(estudiosSemilla.find((e) => e.id === p.estudioId)?.tono.estilo ?? "cercano"),
      contenido: p.contenido as Contenido,
    })),
];

const raices = (texto: string) => new Set(palabrasClave(texto).map((p) => p.slice(0, 5)));

function buscar(tema: string, trato: Trato): Ejemplo | null {
  const pedido = raices(tema);
  let mejor: Ejemplo | null = null;
  let puntaje = 0;
  for (const ejemplo of BANCO) {
    if (ejemplo.trato !== trato) continue;
    const propio = raices(ejemplo.tema);
    const comunes = [...propio].filter((r) => pedido.has(r)).length;
    const valor = comunes / Math.max(1, Math.min(propio.size, pedido.size));
    if (valor > puntaje) {
      mejor = ejemplo;
      puntaje = valor;
    }
  }
  return puntaje >= 0.5 ? mejor : null;
}

function generico(s: Solicitud, trato: Trato): Contenido {
  const vos = trato === "vos";
  const etiqueta = "#" + s.area.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
  return {
    titulo: s.tema,
    bajada: vos ? "Lo básico que conviene saber." : "Aspectos generales a tener en cuenta.",
    puntos: vos
      ? [
          { titulo: "Informate antes de decidir", texto: "Conocer tus derechos es el primer paso." },
          { titulo: "Reuní la documentación", texto: "Contratos, comprobantes y comunicaciones por escrito." },
          { titulo: "Prestá atención a los plazos", texto: "Muchos trámites y reclamos tienen tiempos que corren." },
          { titulo: "Consultá tu situación", texto: "Los detalles de cada situación cambian la respuesta." },
        ]
      : [
          { titulo: "Infórmese antes de decidir", texto: "Conocer sus derechos es el primer paso." },
          { titulo: "Reúna la documentación", texto: "Contratos, comprobantes y comunicaciones por escrito." },
          { titulo: "Atienda los plazos", texto: "Muchos trámites y reclamos tienen tiempos que corren." },
          { titulo: "Solicite asesoramiento", texto: "Los detalles de cada situación modifican la respuesta." },
        ],
    cierre: vos ? "Cada situación es distinta. Consultá con un profesional." : "Cada situación requiere un análisis particular.",
    texto: `${s.tema}: ${vos ? "un tema sobre el que conviene informarse con tiempo" : "un tema sobre el que conviene informarse con tiempo"}. ${
      vos
        ? "Reuní la documentación, prestá atención a los plazos y consultá antes de tomar una decisión."
        : "Reúna la documentación, atienda los plazos y solicite asesoramiento antes de tomar una decisión."
    }\n\n${ACLARACION}`,
    hashtags: [etiqueta, "#Abogados", "#Derecho", "#InformaciónLegal"],
  };
}

// Aplica el pedido de cambios a un texto prearmado, hasta donde se puede sin IA.
function aplicarCambios(c: Contenido, s: Solicitud, trato: Trato): Contenido {
  const pedido = normalizar(s.comentario ?? "");
  const nuevo = { ...c };
  if (/cort|breve|resum|menos texto/.test(pedido)) {
    nuevo.puntos = c.puntos.slice(0, 3).map((p) => ({ titulo: p.titulo }));
    nuevo.texto = `${c.texto.split("\n\n")[0]}\n\n${ACLARACION}`;
  }
  if (/caso|particular|aclar/.test(pedido)) nuevo.cierre = "Cada situación se evalúa en particular.";
  if (s.anterior && s.anterior.titulo === c.titulo) {
    nuevo.titulo = trato === "vos" ? `${s.tema}: lo que tenés que saber` : `${s.tema}: aspectos clave`;
  }
  return nuevo;
}

export function contenidoDeEjemplo(s: Solicitud): Resultado {
  const trato = tratoDe(s.estudio.tono.estilo);
  const hallado = buscar(s.tema, trato);
  let contenido = hallado ? structuredClone(hallado.contenido) : generico(s, trato);
  if (s.comentario || s.anterior) contenido = aplicarCambios(contenido, s, trato);
  contenido.puntos = contenido.puntos.slice(0, MAX_PUNTOS[s.formato]);
  return { contenido, origen: hallado ? "ejemplo" : "generico" };
}
