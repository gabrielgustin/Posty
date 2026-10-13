import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { CATEGORIAS, revisar, type Alerta } from "@/lib/cumplimiento";
import { FORMATOS, type Contenido } from "@/lib/tipos";
import { contenidoDeEjemplo } from "./ejemplos";
import { ACLARACION, MAX_PUNTOS, type Resultado, type Solicitud } from "./tipos";

const MODELO = "claude-opus-5-5";

const Esquema = z.object({
  titulo: z.string(),
  bajada: z.string(),
  puntos: z.array(z.object({ titulo: z.string(), texto: z.string() })),
  cierre: z.string(),
  texto: z.string(),
  hashtags: z.array(z.string()),
});

const SISTEMA = `Redactás contenido para las redes sociales de estudios jurídicos de Argentina. Cada pieza la revisa y aprueba un abogado del estudio antes de publicarse, así que tu trabajo es entregarle un borrador que pueda aprobar sin correcciones.

Qué tipo de contenido es
Divulgación general y educativa sobre derecho argentino vigente, para personas sin formación jurídica: qué es un trámite, qué pasos tiene, qué conviene hacer o guardar. Español rioplatense, claro y sin tecnicismos.

Reglas de cumplimiento (son reglas de ética profesional; una pieza que las rompe no se puede publicar)
- Nada de promesas ni garantías de resultado ("ganamos", "cobrás seguro", "garantizamos", porcentajes de éxito).
- Nada de testimonios, clientes ni casos concretos, ni reales ni inventados.
- Nada de comparaciones con otros estudios o abogados, ni afirmaciones de superioridad ("el mejor", "líderes").
- Nada de sensacionalismo: sin urgencias, sin exageraciones, sin signos de exclamación repetidos.
- No afirmes nada sobre una situación particular: cada caso depende de sus circunstancias.

Precisión
Los lectores pueden actuar según lo que lean. Incluí un plazo, un monto o un porcentaje solo si estás seguro de que es correcto y vigente en Argentina; si no, describí el concepto sin el número. No cites artículos ni números de ley.

Tono del estudio
- "cercano": tratá de vos, frases cortas y cálidas.
- "formal": tratá de usted, redacción sobria y precisa.
- "didactico": tratá de vos, explicando paso a paso con ejemplos simples.
Respetá además las indicaciones de estilo propias del estudio.

Formato de la pieza
- titulo: hasta 60 caracteres. bajada: hasta 70. cierre: hasta 70, invita a consultar sin prometer nada.
- post: 3 o 4 puntos, solo con titulo (hasta 45 caracteres); texto vacío.
- carrusel: 4 o 5 puntos; titulo hasta 40 caracteres y texto hasta 120.
- historia: 3 puntos; titulo hasta 32 caracteres y texto hasta 70.
- reel: 3 puntos; titulo es lo que se lee en pantalla (hasta 36 caracteres) y texto es la frase que se dice en voz alta (hasta 110).
- texto: el pie de la publicación, en 2 o 3 párrafos breves separados por una línea en blanco. El último párrafo es exactamente: "${ACLARACION}"
- hashtags: entre 4 y 6, cada uno con #, sin espacios.

Si el tema pedido coincide con un tema prohibido del estudio o solo puede tratarse hablando de un caso concreto, escribí igual una pieza general y educativa sobre el área de práctica, sin tocar lo prohibido.`;

function pedido(s: Solicitud, alertas?: Alerta[]) {
  const partes = [
    `Estudio: ${s.estudio.nombre}`,
    `Tono: ${s.estudio.tono.estilo}. Indicaciones de estilo: ${s.estudio.tono.notas || "ninguna"}`,
    `Temas prohibidos del estudio: ${s.estudio.temasProhibidos.join("; ") || "ninguno"}`,
    `Área de práctica: ${s.area}`,
    `Formato: ${FORMATOS[s.formato].toLowerCase()}`,
    `Tema: ${s.tema}`,
  ];
  if (s.anterior) partes.push(`Versión anterior de la pieza:\n${JSON.stringify(s.anterior, null, 2)}`);
  if (s.comentario) partes.push(`El abogado pidió estos cambios sobre la versión anterior: ${s.comentario}`);
  if (alertas?.length) {
    partes.push(
      `Tu borrador anterior no pasó el chequeo de cumplimiento. Reescribilo sin estas frases ni otras equivalentes:\n${alertas
        .map((a) => `- "${a.frase}" (${CATEGORIAS[a.categoria].nombre})`)
        .join("\n")}`,
    );
  }
  return partes.join("\n\n");
}

async function redactar(cliente: Anthropic, s: Solicitud, alertas?: Alerta[]): Promise<Contenido | null> {
  const respuesta = await cliente.messages.parse({
    model: MODELO,
    max_tokens: 8000,
    system: SISTEMA,
    messages: [{ role: "user", content: pedido(s, alertas) }],
    output_config: { effort: "low", format: zodOutputFormat(Esquema) },
  });
  const salida = respuesta.parsed_output;
  if (respuesta.stop_reason === "refusal" || !salida) return null;
  return {
    ...salida,
    puntos: salida.puntos
      .slice(0, MAX_PUNTOS[s.formato])
      .map((p) => (p.texto.trim() ? p : { titulo: p.titulo })),
    hashtags: salida.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)),
  };
}

// Devuelve el contenido de una pieza. Usa Claude si hay ANTHROPIC_API_KEY en el
// entorno; si no hay clave o la llamada falla, devuelve un texto de ejemplo
// para que la demo nunca se quede sin respuesta.
export async function generarTexto(s: Solicitud): Promise<Resultado> {
  if (!process.env.ANTHROPIC_API_KEY) return contenidoDeEjemplo(s);

  try {
    const cliente = new Anthropic();
    let contenido = await redactar(cliente, s);
    // Si el borrador no pasa el chequeo, se pide una sola corrección.
    const alertas = contenido ? revisar(contenido) : [];
    if (contenido && alertas.length > 0) contenido = (await redactar(cliente, s, alertas)) ?? contenido;
    if (contenido) return { contenido, origen: "claude" };
    return { ...contenidoDeEjemplo(s), aviso: "La IA no pudo redactar esta pieza. Se usó un texto de ejemplo." };
  } catch (error) {
    let motivo = "No se pudo conectar con la IA.";
    if (error instanceof Anthropic.AuthenticationError) motivo = "La clave de la API de Claude no es válida.";
    else if (error instanceof Anthropic.RateLimitError) motivo = "La IA está recibiendo demasiados pedidos.";
    else if (error instanceof Anthropic.APIError) motivo = `La IA respondió con un error (${error.status ?? "sin código"}).`;
    console.error("[generarTexto]", error);
    return { ...contenidoDeEjemplo(s), aviso: `${motivo} Se usó un texto de ejemplo.` };
  }
}

export function iaDisponible() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}
