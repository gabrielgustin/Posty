import { CATEGORIAS, nivelDe, categoriasDe, type Categoria } from "@/lib/cumplimiento";
import { tipoDeRubro } from "@/lib/rubros";
import { ejemplosAprobados, type Recuerdo } from "@/lib/memoria";
import { FORMATOS } from "@/lib/tipos";
import { describirPautas } from "./pautas";
import type { Perfil } from "./tipos";

const ESCALA = (valor: number, bajo: string, alto: string) =>
  valor <= 2 ? bajo : valor >= 4 ? alto : `intermedio entre ${bajo} y ${alto}`;

const lista = (items: string[]) => (items.length ? items.join("; ") : "sin definir");

// Cuentas de Instagram que la marca eligió como inspiración. La IA no ve lo que
// publican: solo lo que la marca cuenta de ellas.
function referenciasDe(p: Perfil) {
  const refs = p.referencias ?? [];
  if (refs.length === 0) return "";
  const filas = refs.slice(0, 10).map((r) => {
    const nota = r.nota?.trim() ? ` · lo que le gusta de esa cuenta: ${r.nota.trim().slice(0, 300)}` : "";
    const ejemplo = r.ejemplo?.trim() ? `\n  Publicación de ejemplo que pegó la marca: ${r.ejemplo.trim().slice(0, 1500)}` : "";
    return `- @${r.usuario}${nota}${ejemplo}`;
  });
  return `Cuentas de Instagram que la marca toma como referencia (no tenés acceso a lo que publican; solo sabés lo que la marca cuenta de ellas):\n${filas.join("\n")}`;
}

// Todo lo que la marca cargó en su perfil, en texto, para dárselo a la IA.
export function describirPerfil(p: Perfil) {
  const v = p.voz;
  const trato = { vos: "de vos (voseo rioplatense)", usted: "de usted", tu: "de tú" }[v.trato];
  const emojis = { nunca: "no usa emojis", pocos: "usa algún emoji ocasional", frecuentes: "usa emojis con frecuencia" }[v.emojis];
  return [
    `Marca: ${p.nombre}${p.bajada ? ` (${p.bajada})` : ""}. Rubro: ${p.rubro}.`,
    `Qué hace: ${p.descripcion || "sin definir"}`,
    `Áreas o servicios: ${lista(p.areas)}`,
    `Diferenciales: ${lista(p.diferenciales)}`,
    p.preguntas?.length ? `Preguntas que le hacen sus clientes: ${lista(p.preguntas)}` : "",
    p.proceso?.length ? `Cómo trabaja, paso a paso: ${lista(p.proceso)}` : "",
    p.errores?.length ? `Errores comunes que ve en su rubro: ${lista(p.errores)}` : "",
    p.datos?.length ? `Datos propios y reales: ${lista(p.datos)}` : "",
    p.sitio?.ideas.length ? `Ideas posibles que salieron de su sitio web (anclas para publicaciones): ${lista(p.sitio.ideas)}` : "",
    `Público: ${p.publico.descripcion || "sin definir"}.${p.publico.zona ? ` Zona: ${p.publico.zona}.` : ""}`,
    `Objetivos del contenido: ${lista(p.objetivos)}`,
    `Pilares de contenido: ${lista(p.pilares)}`,
    `Voz: trata ${trato}; tono ${ESCALA(v.formalidad, "relajado", "formal")}; ${ESCALA(v.calidez, "sobrio", "cálido")}; lenguaje ${ESCALA(v.tecnicismo, "simple", "técnico")}; textos ${ESCALA(v.extension, "breves", "detallados")}; ${emojis}.`,
    `Palabras y expresiones propias: ${lista(v.palabrasSi)}`,
    `Palabras que evita: ${lista(v.palabrasNo)}`,
    `Frases de la marca: ${lista(v.frases)}`,
    `Llamado a la acción preferido: ${v.llamado || "sin definir"}`,
    v.ejemplos ? `Textos que le gustan como referencia de estilo:\n${v.ejemplos}` : "",
    v.notas ? `Otras indicaciones de estilo: ${v.notas}` : "",
    referenciasDe(p),
    describirPautas(p.pautas),
    `Temas sobre los que quiere publicar: ${lista(p.temasPermitidos)}`,
    `Temas prohibidos: ${lista(p.temasProhibidos)}`,
    `Hashtags que van siempre: ${p.hashtagsFijos.join(" ") || "ninguno"}`,
    `Aclaración que cierra cada texto: ${p.aclaracion || "ninguna"}`,
    `Contacto: ${[p.contacto.whatsapp, p.contacto.web, p.contacto.email, p.contacto.direccion, p.contacto.horario].filter(Boolean).join(" · ") || "sin definir"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function describirMemoria(memoria: Recuerdo[] = [], mes?: string) {
  if (memoria.length === 0) return "Todavía no hay piezas anteriores.";
  const delMes = mes ? memoria.filter((r) => r.fecha.startsWith(mes)) : [];
  const anteriores = mes ? memoria.filter((r) => !r.fecha.startsWith(mes)) : memoria;
  const bloques: string[] = [];
  if (delMes.length > 0) {
    const filas = delMes.map((r) => `- ${r.fecha} · ${r.formato} · ${r.tema} · ${r.titulo}${r.angulo ? ` · ${r.angulo}` : ""}`);
    bloques.push(`Ya escrito para este mes (no repitas título, ángulo, ancla ni puntos):\n${filas.join("\n")}`);
  }
  if (anteriores.length > 0) {
    const filas = anteriores.slice(0, 40).map((r) => `- ${r.fecha} · ${r.formato} · tema: ${r.tema} · título: ${r.titulo}`);
    bloques.push(`${mes ? "Piezas anteriores (solo títulos)" : "Piezas anteriores de la marca"}:\n${filas.join("\n")}`);
  }
  return bloques.join("\n\n");
}

// "Así le gusta a la marca": piezas que ya aprobó, recortadas, para imitar el estilo y no el contenido.
export function describirEjemplos(memoria: Recuerdo[] = [], formato: string, cantidad: number) {
  const filas = ejemplosAprobados(memoria, formato, cantidad).map(
    (r) => `- Título: ${r.titulo}\n  Bajada: ${r.ejemplo!.bajada}\n  Texto: ${r.ejemplo!.texto}`,
  );
  if (filas.length === 0) return "";
  return `Así le gusta a la marca (piezas que ya aprobó; imitá el estilo, el largo y el ritmo, nunca el contenido):\n${filas.join("\n")}`;
}

const REGLAS: Record<Categoria, string> = {
  promesa: 'Nada de promesas ni garantías de resultado ("garantizamos", "seguro", porcentajes de éxito).',
  testimonio: "Nada de testimonios, clientes ni casos concretos, ni reales ni inventados.",
  comparacion: 'Nada de comparaciones con colegas o competidores, ni afirmaciones de superioridad ("el mejor", "líderes").',
  sensacionalismo: "Nada de sensacionalismo: sin urgencias, sin exageraciones, sin signos de exclamación repetidos.",
  salud: "Nada de decir que algo cura, sana o elimina una dolencia, ni de resultados médicos o físicos prometidos.",
  antesydespues: 'Nada de "antes y después" ni de mostrar una transformación como prueba de un resultado.',
};

// Variantes por rubro cuando la regla general no alcanza.
const REGLAS_PROMESA: Record<string, string> = {
  finanzas: 'Nada de rentabilidades, ganancias ni retornos "asegurados" o "garantizados", ni de "sin riesgo".',
  fitness: 'Nada de kilos que se bajan en plazos fijos, de "sin esfuerzo", de "resultados garantizados" ni de milagros.',
  salud: 'Nada de resultados "garantizados", "definitivos" o "para siempre", ni de "sin riesgo".',
};

// Reglas del rubro para la IA. Las que bloquean impiden publicar; las que avisan son recomendaciones.
export function reglasDe(rubro: string) {
  const tipo = tipoDeRubro(rubro).id;
  return categoriasDe(rubro)
    .map((c) => {
      const texto = c === "promesa" ? (REGLAS_PROMESA[tipo] ?? REGLAS.promesa) : REGLAS[c];
      return nivelDe(c, rubro) === "bloquea"
        ? `- ${texto} (${CATEGORIAS[c].nombre})`
        : `- ${texto.replace(/^Nada de/, "Evitá")} (${CATEGORIAS[c].nombre}; recomendación, no frena la pieza)`;
    })
    .join("\n");
}

export const FORMATO_DE_PIEZA = `Formato de cada pieza
- titulo: hasta 60 caracteres. bajada: hasta 70. cierre: hasta 70.
- resaltado: UNA sola palabra del título, escrita igual que en el título, la que da el giro o lo que más importa (nunca el nombre de la marca); vacío si ninguna se destaca.
- Elegí el tipo de pieza que pide el tema; no todo es una lista:
  · educa (consejo, explicación; los errores que la marca ve en su trabajo, las preguntas que le hacen a ella, cómo lo hace ella): post con 3 o 4 puntos.
  · producto o lanzamiento (algo nuevo, un servicio, un plato, una colección): post con 0 a 2 puntos; el protagonista es el título y la bajada.
  · promo o novedad (solo con datos del perfil o de lo que la marca cuenta del mes): post con 0 a 2 puntos.
  · detrás de escena o equipo: post con 0 a 2 puntos, tono cercano.
  · comunidad (pregunta, invitación, fecha especial): post con 0 a 2 puntos.
- post: solo con titulo en cada punto (hasta 45 caracteres); texto vacío. La cantidad de puntos depende del tipo de pieza (arriba).
- carrusel: 4 o 5 puntos; titulo hasta 40 caracteres y texto hasta 120. Cada punto lleva rotulo (hasta 14 caracteres, en mayúsculas: «PASO 2», «ERROR 1», «CLAVE», «TIP»; si son pasos o errores, numerados). Si un punto tiene varias ideas cortas, el texto son 2 o 3 viñetas, una por renglón (separadas por salto de línea), de hasta 36 caracteres cada una; si no, una sola frase.
- rotulo vacío en post, historia y reel.
- estilo: el estilo de fondo que mejor acompaña el tema y el tono de esta pieza, uno de: minimalista, vibrante, elegante, organico, geometrico, textura. Vacío si da igual.
- imagenUnica: true solo si es una publicación especial que merece una imagen creada a medida (un lanzamiento, una promoción, una novedad fuerte o el carrusel insignia del mes); en el resto, false. Historias y reels, siempre false.
- historia: 3 puntos; titulo hasta 32 caracteres y texto hasta 70.
- reel: 3 puntos; titulo es lo que se lee en pantalla (hasta 36 caracteres) y texto es la frase que se dice en voz alta (hasta 110).
- texto: el pie de la publicación, en 2 o 3 párrafos breves separados por una línea en blanco. Si la marca tiene una aclaración de cierre, el último párrafo es exactamente esa aclaración.
- hashtags: entre 4 y 6 en total, cada uno con #, sin espacios, incluyendo los que la marca usa siempre.`;

export const formatosValidos = Object.keys(FORMATOS);
