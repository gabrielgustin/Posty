import { CATEGORIAS, categoriasDe } from "@/lib/cumplimiento";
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

export function describirMemoria(memoria: Recuerdo[] = []) {
  if (memoria.length === 0) return "Todavía no hay piezas anteriores.";
  return memoria
    .slice(0, 60)
    .map((r) => `- ${r.fecha} · ${r.formato} · tema: ${r.tema} · título: ${r.titulo}`)
    .join("\n");
}

// "Así le gusta a la marca": piezas que ya aprobó, recortadas, para imitar el estilo y no el contenido.
export function describirEjemplos(memoria: Recuerdo[] = [], formato: string, cantidad: number) {
  const filas = ejemplosAprobados(memoria, formato, cantidad).map(
    (r) => `- Título: ${r.titulo}\n  Bajada: ${r.ejemplo!.bajada}\n  Texto: ${r.ejemplo!.texto}`,
  );
  if (filas.length === 0) return "";
  return `Así le gusta a la marca (piezas que ya aprobó; imitá el estilo, el largo y el ritmo, nunca el contenido):\n${filas.join("\n")}`;
}

const REGLAS: Record<string, string> = {
  promesa: 'Nada de promesas ni garantías de resultado ("garantizamos", "seguro", porcentajes de éxito).',
  testimonio: "Nada de testimonios, clientes ni casos concretos, ni reales ni inventados.",
  comparacion: 'Nada de comparaciones con colegas o competidores, ni afirmaciones de superioridad ("el mejor", "líderes").',
  sensacionalismo: "Nada de sensacionalismo: sin urgencias, sin exageraciones, sin signos de exclamación repetidos.",
};

export function reglasDe(rubro: string) {
  return categoriasDe(rubro)
    .map((c) => `- ${REGLAS[c]} (${CATEGORIAS[c].nombre})`)
    .join("\n");
}

export const FORMATO_DE_PIEZA = `Formato de cada pieza
- titulo: hasta 60 caracteres. bajada: hasta 70. cierre: hasta 70.
- post: 3 o 4 puntos, solo con titulo (hasta 45 caracteres); texto vacío.
- carrusel: 4 o 5 puntos; titulo hasta 40 caracteres y texto hasta 120.
- historia: 3 puntos; titulo hasta 32 caracteres y texto hasta 70.
- reel: 3 puntos; titulo es lo que se lee en pantalla (hasta 36 caracteres) y texto es la frase que se dice en voz alta (hasta 110).
- texto: el pie de la publicación, en 2 o 3 párrafos breves separados por una línea en blanco. Si la marca tiene una aclaración de cierre, el último párrafo es exactamente esa aclaración.
- hashtags: entre 4 y 6 en total, cada uno con #, sin espacios, incluyendo los que la marca usa siempre.`;

export const formatosValidos = Object.keys(FORMATOS);
