import { z } from "zod";
import { CATEGORIAS, revisar, type Alerta } from "@/lib/cumplimiento";
import { FORMATOS, type Contenido, type Formato } from "@/lib/tipos";
import { describirContexto } from "@/lib/contexto-mes";
import { contenidoDeEjemplo } from "./ejemplos";
import { iaDisponible, pedirJSON, sumarUso, motivoDeError, type Uso } from "./openrouter";

export { iaDisponible };
import { describirMemoria, describirPerfil, FORMATO_DE_PIEZA, reglasDe } from "./perfil";
import { MAX_PUNTOS, type Resultado, type Solicitud } from "./tipos";

export { MODELO, motivoDeError } from "./openrouter";

export const EsquemaPieza = z.object({
  titulo: z.string(),
  bajada: z.string(),
  puntos: z.array(z.object({ titulo: z.string(), texto: z.string() })),
  cierre: z.string(),
  texto: z.string(),
  hashtags: z.array(z.string()),
});

export const OFICIO = `Sos el responsable de contenido para redes sociales de una marca: hacés el trabajo de un community manager. Cada pieza la revisa y aprueba una persona de la marca antes de publicarse, así que tu trabajo es entregarle un borrador que pueda aprobar sin correcciones.

Escribís en español rioplatense, con la voz que la marca definió en su perfil. El perfil es tu fuente principal: respetá el trato, el tono, las palabras propias y las que evita, y usá su llamado a la acción cuando tenga sentido.

Precisión
La gente puede actuar según lo que lea. Incluí un dato concreto (plazos, montos, porcentajes, precios, horarios) solo si figura en el perfil o estás seguro de que es correcto y vigente en Argentina; si no, explicá la idea sin el número. No inventes servicios, promociones, premios ni datos de la marca.

Referencias
Si la marca cargó cuentas de Instagram de referencia, usalas para entender qué estilo, qué temas y qué formatos le gustan. Son inspiración: nunca copies ni parafrasees de cerca textos o ideas de otras cuentas, y nunca afirmes que viste sus publicaciones.

No repetir
Recibís la lista de piezas anteriores de la marca. Podés volver sobre un tema, pero con otro ángulo, otro título y otros puntos: nunca entregues una pieza igual a una anterior.`;

export function limpiar(salida: z.infer<typeof EsquemaPieza>, formato: Formato): Contenido {
  return {
    ...salida,
    puntos: salida.puntos.slice(0, MAX_PUNTOS[formato]).map((p) => (p.texto.trim() ? p : { titulo: p.titulo })),
    hashtags: salida.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)),
  };
}

function sistema(s: Solicitud) {
  return `${OFICIO}

Reglas de cumplimiento del rubro (una pieza que las rompe no se puede publicar)
${reglasDe(s.estudio.rubro)}
Si el tema pedido coincide con un tema prohibido de la marca, escribí igual una pieza general sobre el área, sin tocar lo prohibido.

${FORMATO_DE_PIEZA}

Perfil de la marca
${describirPerfil(s.estudio)}

Piezas anteriores de la marca
${describirMemoria(s.memoria)}`;
}

function pedido(s: Solicitud, alertas?: Alerta[]) {
  const partes = [`Área o servicio: ${s.area}`, `Formato: ${FORMATOS[s.formato].toLowerCase()}`, `Tema: ${s.tema}`];
  if (s.contextoMes) {
    partes.push(
      `Lo que la marca te cuenta de este mes (usalo para que la pieza sea más personal y actual; no inventes datos, fechas ni precios que no estén acá ni en el perfil):\n${describirContexto(s.contextoMes)}`,
    );
  }
  if (s.enfoque) partes.push(`Enfoque que la marca aprobó para esta pieza (respetalo): ${s.enfoque}`);
  if (s.anterior) partes.push(`Versión anterior de la pieza:\n${JSON.stringify(s.anterior, null, 2)}`);
  if (s.comentario) partes.push(`La marca pidió estos cambios sobre la versión anterior: ${s.comentario}`);
  if (alertas?.length) {
    partes.push(
      `Tu borrador anterior no pasó el chequeo de cumplimiento. Reescribilo sin estas frases ni otras equivalentes:\n${alertas
        .map((a) => `- "${a.frase}" (${CATEGORIAS[a.categoria].nombre})`)
        .join("\n")}`,
    );
  }
  return partes.join("\n\n");
}

async function redactar(s: Solicitud, alertas?: Alerta[]): Promise<{ contenido: Contenido | null; uso: Uso }> {
  const { dato, uso } = await pedirJSON({
    sistema: sistema(s),
    mensajes: [{ role: "user", content: pedido(s, alertas) }],
    esquema: EsquemaPieza,
    nombre: "pieza",
  });
  return { contenido: dato ? limpiar(dato, s.formato) : null, uso };
}

// Devuelve el contenido de una pieza. Usa la IA si hay OPENROUTER_API_KEY en el entorno; si no hay
// clave o la llamada falla, devuelve un texto de ejemplo para que la demo nunca se quede sin respuesta.
export async function generarTexto(s: Solicitud): Promise<Resultado> {
  if (!iaDisponible()) return contenidoDeEjemplo(s);

  try {
    let { contenido, uso } = await redactar(s);
    // Si el borrador no pasa el chequeo, se pide una sola corrección.
    const alertas = contenido ? revisar(contenido, s.estudio.rubro) : [];
    if (contenido && alertas.length > 0) {
      const segunda = await redactar(s, alertas);
      uso = sumarUso(uso, segunda.uso);
      contenido = segunda.contenido ?? contenido;
    }
    if (contenido) return { contenido, origen: "claude", costoUsd: uso.costoUsd };
    return { ...contenidoDeEjemplo(s), aviso: "La IA no pudo redactar esta pieza. Se usó un texto de ejemplo.", costoUsd: uso.costoUsd };
  } catch (error) {
    console.error("[generarTexto]", error);
    return { ...contenidoDeEjemplo(s), aviso: `${motivoDeError(error)} Se usó un texto de ejemplo.`, costoUsd: 0 };
  }
}
