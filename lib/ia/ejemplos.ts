import estudiosSemilla from "@/data/estudios.json";
import piezasSemilla from "@/data/piezas.json";
import { revisar } from "@/lib/cumplimiento";
import { parecido, sobreElMismoTema, tituloRepetido, type Recuerdo } from "@/lib/memoria";
import { recortarTitulo } from "@/lib/planificador";
import { bajadasDe, cierreDe, consejosDe, esJuridico, tipoDeRubro } from "@/lib/rubros";
import { normalizar } from "@/lib/texto";
import type { Contenido } from "@/lib/tipos";
import { MAX_PUNTOS, type Perfil, type Resultado, type Solicitud } from "./tipos";

// Textos prearmados para que la demo funcione sin clave de API.
type Trato = "vos" | "usted";

interface Ejemplo {
  tema: string;
  trato: Trato;
  contenido: Contenido;
}

const ACLARACION = "Contenido orientativo. No reemplaza el asesoramiento legal.";

function ejemplo(
  trato: Trato,
  tema: string,
  titulo: string,
  bajada: string,
  puntos: [string, string][],
  cierre: string,
  texto: string,
  hashtags: string[],
): Ejemplo {
  return {
    tema,
    trato,
    contenido: {
      titulo,
      bajada,
      puntos: puntos.map(([t, d]) => ({ titulo: t, texto: d })),
      cierre,
      texto: `${texto}\n\n${ACLARACION}`,
      hashtags,
    },
  };
}

const EXTRAS: Ejemplo[] = [
  ejemplo(
    "vos",
    "Indemnización por despido",
    "Indemnización por despido: qué se tiene en cuenta",
    "Los conceptos que suelen integrar la liquidación.",
    [
      ["Tu antigüedad", "El tiempo trabajado es uno de los datos centrales del cálculo."],
      ["Tu remuneración", "Se toma como base el sueldo, con los límites que fija la ley."],
      ["El preaviso", "Si no te avisaron con anticipación, corresponde un pago que lo sustituye."],
      ["Aguinaldo y vacaciones", "Se suman las partes proporcionales que no llegaste a cobrar."],
    ],
    "El cálculo depende de cada situación. Consultá antes de firmar.",
    "La liquidación por despido no es un número único: se arma con varios conceptos, como la antigüedad, la remuneración, el preaviso y los proporcionales de aguinaldo y vacaciones.\n\nEl resultado depende del régimen y del convenio que se aplique en cada situación.",
    ["#DerechoLaboral", "#Despido", "#Indemnización", "#TusDerechos"],
  ),
  ejemplo(
    "vos",
    "Renuncia al trabajo: cómo se comunica",
    "¿Vas a renunciar? Hacelo bien",
    "Lo que conviene saber antes de avisar.",
    [
      ["Tiene que ser por escrito", "La renuncia se comunica de manera formal: no alcanza con avisar de palabra."],
      ["Guardá la constancia", "Es tu prueba de la fecha en que renunciaste."],
      ["Revisá tu liquidación final", "Incluye los días trabajados y los proporcionales de aguinaldo y vacaciones."],
      ["Pedí tu documentación", "Al terminar la relación laboral corresponde que te entreguen los certificados de trabajo."],
    ],
    "Antes de firmar, consultá.",
    "Renunciar también tiene sus formas. Comunicarlo por escrito y guardar la constancia te evita problemas después.\n\nRevisá la liquidación final y pedí tu documentación de trabajo.",
    ["#DerechoLaboral", "#Renuncia", "#Trabajo", "#TusDerechos"],
  ),
  ejemplo(
    "vos",
    "Régimen de comunicación con los hijos",
    "Régimen de comunicación: qué es",
    "El derecho de los hijos a mantener el vínculo con ambos progenitores.",
    [
      ["Es un derecho de los hijos", "Busca que mantengan el vínculo con el progenitor con el que no conviven."],
      ["Puede acordarse", "Los progenitores pueden pactarlo y pedir que un juez lo apruebe."],
      ["Si no hay acuerdo, decide un juez", "Siempre mirando el interés de los chicos."],
      ["Puede cambiar con el tiempo", "Se adapta a la edad y a las necesidades de cada etapa."],
    ],
    "Cada familia es distinta. Consultá tu situación.",
    "Cuando los progenitores no conviven, el régimen de comunicación organiza cómo los hijos mantienen el vínculo con ambos.\n\nPuede acordarse entre las partes o, si no hay acuerdo, lo define un juez.",
    ["#DerechoDeFamilia", "#Familia", "#Hijos", "#Abogados"],
  ),
  ejemplo(
    "vos",
    "Unión convivencial: qué es",
    "Unión convivencial: qué tenés que saber",
    "Convivir en pareja también tiene efectos legales.",
    [
      ["No es lo mismo que el matrimonio", "Tiene reglas propias y efectos más acotados."],
      ["Se puede inscribir", "La inscripción en el Registro Civil sirve como prueba de la unión."],
      ["Existen los pactos de convivencia", "Permiten acordar por escrito cómo se organizan los bienes y los gastos."],
      ["La vivienda tiene resguardos", "La ley prevé protección para el hogar en las uniones inscriptas."],
    ],
    "Ordenar los papeles a tiempo evita conflictos. Consultá.",
    "La unión convivencial no es un matrimonio, pero tampoco es un vacío legal: tiene reglas propias.\n\nInscribirla y firmar un pacto de convivencia son dos formas de dejar las cosas claras.",
    ["#DerechoDeFamilia", "#UniónConvivencial", "#Pareja", "#Abogados"],
  ),
  ejemplo(
    "vos",
    "Qué documentos guardar de tu trabajo",
    "Los papeles de tu trabajo que conviene guardar",
    "Ordenarlos hoy te ahorra problemas mañana.",
    [
      ["Recibos de sueldo", "Son la constancia de lo que cobraste y de tus datos laborales."],
      ["Comunicaciones por escrito", "Telegramas, cartas documento y mails."],
      ["Certificados médicos", "Y la constancia de haberlos entregado."],
      ["Constancias de aportes", "Podés consultarlas en los organismos oficiales."],
    ],
    "Guardá todo en un solo lugar. Ante una duda, consultá.",
    "Hay papeles del trabajo que conviene guardar siempre: recibos, comunicaciones por escrito, certificados médicos y constancias de aportes.\n\nTenerlos ordenados ayuda si alguna vez necesitás hacer un reclamo.",
    ["#DerechoLaboral", "#Trabajo", "#TusDerechos", "#ReciboDeSueldo"],
  ),
  ejemplo(
    "vos",
    "Quiénes heredan cuando no hay testamento",
    "Sin testamento, ¿quién hereda?",
    "La ley establece un orden.",
    [
      ["Los hijos y demás descendientes", "Son los primeros llamados a heredar."],
      ["Los padres y demás ascendientes", "Heredan cuando no hay descendientes."],
      ["El cónyuge", "Hereda junto con descendientes o ascendientes, según la situación."],
      ["Otros parientes", "A falta de los anteriores, heredan los colaterales hasta el cuarto grado."],
    ],
    "Cada familia es distinta. Consultá tu situación.",
    "Cuando una persona fallece sin dejar testamento, la ley define quiénes heredan y en qué orden.\n\nPrimero los descendientes, luego los ascendientes, siempre con el lugar que le corresponde al cónyuge.",
    ["#Sucesiones", "#Herencia", "#DerechoDeFamilia", "#Abogados"],
  ),
  ejemplo(
    "usted",
    "Planificación sucesoria",
    "Planificación sucesoria",
    "Herramientas para ordenar el patrimonio en vida.",
    [
      ["El testamento", "Permite disponer de una parte de los bienes, dentro de los límites que fija la ley."],
      ["Las donaciones", "Pueden hacerse en vida, respetando la porción que corresponde a los herederos forzosos."],
      ["La documentación al día", "Títulos e inscripciones en orden simplifican el trámite posterior."],
      ["El diálogo familiar", "Anticipar las decisiones suele prevenir conflictos entre herederos."],
    ],
    "Cada patrimonio requiere un análisis particular.",
    "Planificar la sucesión es ordenar en vida cómo se transmitirá el patrimonio. El testamento y las donaciones son algunas de las herramientas disponibles, siempre dentro de los límites que establece la ley.",
    ["#Sucesiones", "#PlanificaciónSucesoria", "#Herencia", "#DerechoCivil"],
  ),
  ejemplo(
    "usted",
    "Qué es un poder y para qué sirve",
    "¿Qué es un poder?",
    "Una herramienta para actuar por medio de otra persona.",
    [
      ["Autoriza a otra persona a actuar en su nombre", "Para uno o varios actos determinados."],
      ["Puede ser general o especial", "Según el alcance de las facultades que se otorgan."],
      ["Algunos actos exigen escritura pública", "Por ejemplo, los vinculados con inmuebles."],
      ["En general, puede revocarse", "Quien lo otorgó puede dejarlo sin efecto."],
    ],
    "Antes de otorgar un poder, solicite asesoramiento.",
    "Un poder permite que otra persona actúe en su nombre en uno o varios actos. Su alcance depende de las facultades que se otorguen.",
    ["#DerechoCivil", "#Poderes", "#Trámites"],
  ),
  ejemplo(
    "usted",
    "Reserva de compra de un inmueble",
    "Reserva de compra: qué revisar",
    "Aspectos a considerar antes de entregar dinero.",
    [
      ["Qué se está firmando", "La reserva no es el boleto ni la escritura."],
      ["Plazo y condiciones", "Hasta cuándo rige y qué ocurre si la operación no avanza."],
      ["Destino del dinero entregado", "En qué supuestos se devuelve y en cuáles no."],
      ["Situación del inmueble", "Conviene solicitar informes sobre el título y posibles deudas."],
    ],
    "Leer el documento completo antes de firmar es la mejor prevención.",
    "La reserva es el primer documento que suele firmarse al comprar un inmueble. Antes de entregar dinero, conviene revisar su plazo, sus condiciones y qué ocurre si la operación no se concreta.",
    ["#Inmuebles", "#Compraventa", "#DerechoCivil", "#Contratos"],
  ),
];

const tratoDe = (trato: string): Trato => (trato === "usted" ? "usted" : "vos");

// Las piezas de ejemplo que pasan el chequeo de cumplimiento también sirven como banco de textos.
const BANCO: Ejemplo[] = [
  ...EXTRAS,
  ...piezasSemilla
    .filter((p) => revisar(p.contenido, "Estudio jurídico").length === 0)
    .map((p) => ({
      tema: p.tema,
      trato: tratoDe(estudiosSemilla.find((e) => e.id === p.estudioId)?.voz.trato ?? "vos"),
      contenido: p.contenido as Contenido,
    })),
];

// El banco de textos es de un estudio jurídico: solo se usa para ese rubro.
function buscar(tema: string, trato: Trato, rubro: string): Ejemplo | null {
  if (!esJuridico(rubro)) return null;
  let mejor: Ejemplo | null = null;
  let puntaje = 0;
  for (const candidato of BANCO) {
    if (candidato.trato !== trato) continue;
    const valor = parecido(tema, candidato.tema);
    if (valor > puntaje) {
      mejor = candidato;
      puntaje = valor;
    }
  }
  return puntaje >= 0.5 ? mejor : null;
}

const claveDe = (texto: string) => [...texto].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);

const aEtiqueta = (texto: string) =>
  "#" +
  texto
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

// Entre 4 y 6 etiquetas: el área, el rubro, palabras del tema y la marca.
function etiquetasDe(s: Solicitud) {
  const palabras = normalizar(s.tema)
    .split(/[^a-z0-9ñ]+/)
    .filter((p) => p.length >= 6)
    .slice(0, 2);
  const crudas = [s.area, s.estudio.rubro, ...palabras, s.estudio.nombre].map(aEtiqueta).filter((e) => e.length > 2 && e.length <= 30);
  const vistas = new Set<string>();
  return crudas.filter((e) => !vistas.has(e.toLowerCase()) && vistas.add(e.toLowerCase())).slice(0, 5);
}

// Texto neutro cuando no hay IA ni un ejemplo del rubro: habla del área de la marca y de lo que la distingue,
// con consejos del tipo de negocio y sin aclaraciones legales.
function generico(s: Solicitud, trato: Trato): Contenido {
  const tipo = tipoDeRubro(s.estudio.rubro);
  const consejos = consejosDe(s.estudio.rubro, trato);
  const clave = claveDe(s.tema);
  // Tres consejos del tipo de negocio, distintos según el tema: dos piezas seguidas no repiten los mismos.
  const inicio = clave % consejos.length;
  const paso = 1 + (Math.floor(clave / consejos.length) % 2);
  const elegidos = [0, 1, 2].map((n) => consejos[(inicio + n * paso) % consejos.length]);
  const bajadas = bajadasDe(s.estudio.rubro, trato);
  const area = s.area || s.estudio.areas[0] || s.estudio.rubro;
  const diferencial = s.estudio.diferenciales[0]?.trim();
  const primero: [string, string] = [recortarTitulo(area, 32), recortarTitulo(`Lo que ofrecemos en ${area}.`, 70)];
  const aclaracion = s.estudio.aclaracion.trim();
  const parrafos = [
    `${s.tema}: lo contamos desde ${area}.${diferencial ? ` Lo que nos distingue: ${diferencial}.` : ""}`,
    tipo.cierre[trato],
    aclaracion,
  ].filter(Boolean);
  return {
    titulo: recortarTitulo(s.tema, 60),
    bajada: bajadas[clave % bajadas.length],
    puntos: [primero, ...elegidos].map(([titulo, texto]) => ({ titulo, texto })),
    cierre: s.estudio.voz.llamado || cierreDe(s.estudio.rubro, trato),
    texto: parrafos.join("\n\n"),
    hashtags: etiquetasDe(s),
  };
}

// Aplica el pedido de cambios a un texto prearmado, hasta donde se puede sin IA.
export function aplicarCambios(c: Contenido, pedido: string): Contenido {
  const p = normalizar(pedido);
  const nuevo = { ...c };
  if (/cort|breve|resum|menos texto/.test(p)) {
    nuevo.puntos = c.puntos.slice(0, 3).map((x) => ({ titulo: x.titulo }));
    const parrafos = c.texto.split("\n\n");
    nuevo.texto = parrafos.length > 2 ? [parrafos[0], parrafos.at(-1)].join("\n\n") : c.texto;
  }
  if (/caso|particular|aclar/.test(p)) nuevo.cierre = "Cada situación se evalúa en particular.";
  if (/hashtag/.test(p) && /(sin|saca|quita|menos)/.test(p)) nuevo.hashtags = c.hashtags.slice(0, 2);
  return nuevo;
}

// Otro título para volver sobre un tema sin repetir la pieza anterior.
export function otroTitulo(temaCompleto: string, actual: string, cantidad: number, memoria: Recuerdo[], trato: Trato) {
  // "Renuncia al trabajo: cómo se comunica" → "Renuncia al trabajo", para no encadenar dos puntos.
  // El tema se acorta para que el título entre en los 60 caracteres con cualquier sufijo.
  const tema = recortarTitulo(temaCompleto.split(":")[0].trim(), 34);
  const opciones =
    trato === "vos"
      ? [`${tema}: lo que tenés que saber`, `${tema}, en ${cantidad} claves`, `Preguntas frecuentes: ${tema}`, `${tema}, explicado simple`]
      : [`${tema}: aspectos clave`, `${tema}, en ${cantidad} puntos`, `Consultas frecuentes: ${tema}`, `${tema}: nociones generales`];
  const usados = [...memoria, { titulo: actual, tema: temaCompleto, formato: "", fecha: "" }];
  return opciones.find((o) => !tituloRepetido(o, usados)) ?? `${tema}: otra mirada`;
}

// Si ya existe una pieza con el mismo título, cambia el título y el orden de los puntos.
function sinRepetir(c: Contenido, tema: string, memoria: Recuerdo[], trato: Trato): Contenido {
  if (!tituloRepetido(c.titulo, memoria)) return c;
  const previas = sobreElMismoTema(tema, memoria).length || 1;
  const giro = previas % Math.max(1, c.puntos.length);
  return {
    ...c,
    titulo: otroTitulo(tema, c.titulo, c.puntos.length, memoria, trato),
    puntos: [...c.puntos.slice(giro), ...c.puntos.slice(0, giro)],
  };
}

// Ajusta un texto prearmado al perfil: aclaración al pie y hashtags propios de la marca.
function conPerfil(c: Contenido, perfil: Perfil): Contenido {
  const texto = c.texto
    .replace("Este contenido es orientativo y no reemplaza el asesoramiento legal.", ACLARACION)
    .replace(ACLARACION, perfil.aclaracion.trim())
    .trim();
  // Hasta 6 etiquetas: las fijas de la marca siempre quedan y se sacan primero las últimas de las propias.
  const fijas = perfil.hashtagsFijos;
  const propias = c.hashtags.filter((h) => !fijas.includes(h));
  const hashtags = [...new Set([...c.hashtags.filter((h) => fijas.includes(h)), ...propias, ...fijas])];
  while (hashtags.length > 6) {
    const sobra = [...hashtags].reverse().find((h) => !fijas.includes(h));
    if (!sobra) break;
    hashtags.splice(hashtags.indexOf(sobra), 1);
  }
  return { ...c, texto, hashtags };
}

export function contenidoDeEjemplo(s: Solicitud): Resultado {
  const trato = tratoDe(s.estudio.voz.trato);
  const hallado = buscar(s.tema, trato, s.estudio.rubro);
  let contenido = hallado ? structuredClone(hallado.contenido) : generico(s, trato);
  if (s.comentario) contenido = aplicarCambios(contenido, s.comentario);
  const memoria = [...(s.memoria ?? [])];
  if (s.anterior) memoria.push({ tema: s.tema, titulo: s.anterior.titulo, formato: s.formato, fecha: "" });
  contenido = sinRepetir(contenido, s.tema, memoria, trato);
  contenido.puntos = contenido.puntos.slice(0, MAX_PUNTOS[s.formato]);
  // El carrusel pide 4 puntos como mínimo y la historia y el reel, 3: si el texto prearmado trae menos, se completa.
  const minimo = { post: 0, carrusel: 4, historia: 3, reel: 3 }[s.formato];
  if (contenido.puntos.length < minimo) {
    for (const [titulo, texto] of consejosDe(s.estudio.rubro, trato)) {
      if (contenido.puntos.length >= minimo) break;
      if (!contenido.puntos.some((p) => p.titulo === titulo)) contenido.puntos.push({ titulo, texto });
    }
  }
  // En los posts los puntos van solo con título; el texto de cada punto es del carrusel, la historia y el reel.
  if (s.formato === "post") contenido.puntos = contenido.puntos.map((p) => ({ titulo: p.titulo }));
  // Sin IA tampoco falta el marcador: la palabra más larga del título (de 6 letras o más).
  const larga = contenido.titulo.split(/[\s,.:;¿?¡!]+/).filter((w) => w.length >= 6).sort((a, b) => b.length - a.length)[0];
  if (larga && !contenido.resaltado) contenido.resaltado = larga;
  return { contenido: conPerfil(contenido, s.estudio), origen: hallado ? "ejemplo" : "generico" };
}
