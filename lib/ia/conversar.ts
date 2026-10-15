import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { revisarTexto } from "@/lib/cumplimiento";
import { fechaCorta } from "@/lib/fechas";
import { parecido, sobreElMismoTema } from "@/lib/memoria";
import { areaSugerida } from "@/lib/piezas";
import { normalizar, temaProhibido } from "@/lib/texto";
import { FORMATOS, type Formato } from "@/lib/tipos";
import { aplicarCambios, contenidoDeEjemplo, otroTitulo } from "./ejemplos";
import { EsquemaPieza, iaDisponible, limpiar, MODELO, motivoDeError, OFICIO } from "./generarTexto";
import { describirMemoria, describirPerfil, FORMATO_DE_PIEZA, reglasDe } from "./perfil";
import { MAX_PUNTOS, PREFIJO_IMAGEN_GUIA, type Borrador, type Charla, type Respuesta } from "./tipos";

const EsquemaTurno = z.object({
  mensaje: z.string(),
  hayPieza: z.boolean(),
  tema: z.string(),
  formato: z.enum(["post", "carrusel", "historia", "reel"]),
  area: z.string(),
  pieza: EsquemaPieza,
  sugerencias: z.array(z.string()),
});

function sistema(c: Charla) {
  return `${OFICIO}

Cómo conversás
Estás en un chat con una persona de la marca. Juntos arman una pieza: ella te cuenta la idea, vos proponés, ella pide ajustes y vos los aplicás. Hablale con el mismo trato que usa la marca, en mensajes de una a tres oraciones, sin listas ni tecnicismos.
- Si el pedido alcanza para armar una pieza, armala ya: es más útil mostrar una propuesta que hacer preguntas. Elegí vos el formato y el área si no los dijo.
- Preguntá solo cuando de verdad no se entiende qué quiere, y de a una pregunta.
- Cuando pida un cambio, devolvé la pieza completa con ese cambio aplicado y contá en una oración qué cambiaste.
- Si pide algo que rompe las reglas de cumplimiento o un tema prohibido, explicá por qué no y proponé una alternativa.
- Si la persona adjunta imágenes, son una guía: mirá qué muestran (producto, lugar, equipo, estilo, ambiente) y usalas para el tema, el tono y los detalles de la pieza. No inventes datos que no se vean ni se hayan dicho, y no describas personas por su aspecto. Las imágenes no se publican tal cual; si la pieza podría usar una foto de la galería, la elige la persona.
- Si el tema ya se trató antes, decilo y contá qué ángulo distinto elegiste.
En "mensaje" va lo que le decís. En "hayPieza" indicá si este turno incluye una pieza (nueva o modificada); si es falso, dejá los campos de la pieza vacíos. En "sugerencias" proponé hasta 4 pedidos cortos que podría hacerte a continuación, escritos como los escribiría ella.

Reglas de cumplimiento del rubro
${reglasDe(c.estudio.rubro)}

${FORMATO_DE_PIEZA}

Perfil de la marca
${describirPerfil(c.estudio)}

Piezas anteriores de la marca
${describirMemoria(c.memoria)}`;
}

async function conClaude(c: Charla): Promise<Respuesta> {
  // La API necesita que la conversación empiece con un mensaje de la persona.
  const desde = c.mensajes.findIndex((m) => m.rol === "usuario");
  const turnos = c.mensajes.slice(desde).map((m, i, lista) => {
    const ultimo = i === lista.length - 1;
    const borrador = ultimo && c.borrador ? `\n\nPieza en la que estamos trabajando:\n${JSON.stringify(c.borrador, null, 2)}` : "";
    if (m.rol === "usuario" && m.imagenes?.length) {
      const imagenes = m.imagenes.map((src) => ({
        type: "image" as const,
        source: { type: "base64" as const, media_type: "image/jpeg" as const, data: src.slice(PREFIJO_IMAGEN_GUIA.length) },
      }));
      return { role: "user" as const, content: [...imagenes, { type: "text" as const, text: m.texto + borrador }] };
    }
    return { role: m.rol === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto + borrador };
  });

  const respuesta = await new Anthropic().messages.parse({
    model: MODELO,
    max_tokens: 8000,
    system: sistema(c),
    messages: turnos,
    output_config: { effort: "low", format: zodOutputFormat(EsquemaTurno) },
  });
  const salida = respuesta.parsed_output;
  if (respuesta.stop_reason === "refusal" || !salida) {
    return { texto: "No pude armar eso. ¿Probamos con otro enfoque?", borrador: c.borrador, sugerencias: [], origen: "claude" };
  }
  return {
    texto: salida.mensaje,
    borrador: salida.hayPieza
      ? { tema: salida.tema, formato: salida.formato, area: salida.area, contenido: limpiar(salida.pieza, salida.formato) }
      : c.borrador,
    sugerencias: salida.sugerencias.slice(0, 4),
    origen: "claude",
  };
}

// ── Modo demo ───────────────────────────────────────────────────────────────
// Sin clave de IA el asistente entiende un conjunto acotado de pedidos y arma
// las piezas con los textos de ejemplo.

const POR_FORMATO: [RegExp, Formato][] = [
  [/carrusel|laminas|deslizable/, "carrusel"],
  [/historia|story|stories/, "historia"],
  [/reel|video/, "reel"],
  [/post|publicacion|imagen|placa/, "post"],
];

const CON_ARTICULO: Record<Formato, string> = { post: "un post", carrusel: "un carrusel", historia: "una historia", reel: "un reel" };

const formatoEn = (plano: string) => POR_FORMATO.find(([patron]) => patron.test(plano))?.[1] ?? null;

const ENCABEZADO =
  /^[\s¡!¿?,.]*(hola|buenas|buen dia|buenos dias|buenas tardes)?[\s,!.]*(quiero|quisiera|necesito|haceme|hace|armame|arma|creame|crea|generame|genera|preparame|prepara|dame|me gustaria|podes hacer|podrias hacer|hagamos|armemos)?\s*(ahora)?\s*((otro|otra|una|un)\b)?\s*(nuevo|nueva)?\s*((post|publicacion|carrusel|historia|reel|video|pieza|contenido|imagen)\b)?\s*(nuevo|nueva)?\s*(que hable|que trate|hablando)?\s*((sobre|acerca de|del|de|para|con)\b)?\s*/;

function temaDe(texto: string) {
  // Quitar tildes no cambia el largo, así que el corte vale para el texto original.
  const corte = ENCABEZADO.exec(normalizar(texto))?.[0].length ?? 0;
  const tema = texto.slice(corte).replace(/[\s.!?¡¿]+$/, "").trim();
  return tema.charAt(0).toUpperCase() + tema.slice(1);
}

const SUGERENCIAS_DE_AJUSTE = (formato: Formato) => [
  "Hacelo más corto",
  "Otro título",
  formato === "carrusel" ? "Pasalo a reel" : "Pasalo a carrusel",
  "Otra versión",
];

function ideas(c: Charla) {
  const sinUsar = c.estudio.temasPermitidos.filter((t) => sobreElMismoTema(t, c.memoria).length === 0);
  return (sinUsar.length >= 3 ? sinUsar : c.estudio.temasPermitidos).slice(0, 4);
}

function deEjemplo(c: Charla): Respuesta {
  const texto = c.mensajes.at(-1)?.texto.trim() ?? "";
  const plano = normalizar(texto);
  const trato = c.estudio.voz.trato === "usted" ? "usted" : "vos";
  const b = c.borrador;
  const formato = formatoEn(plano);
  const responder = (mensaje: string, borrador: Borrador | null, sugerencias: string[]): Respuesta => ({
    texto: mensaje,
    borrador,
    sugerencias,
    origen: "ejemplo",
  });

  // Un tema de la lista de la marca, escrito tal cual, siempre empieza una pieza nueva.
  const temaConocido = c.estudio.temasPermitidos.some((t) => parecido(t, texto) >= 0.75 && texto.length <= t.length + 25);
  const temaNuevo = temaConocido || /\b(otro tema|otra pieza|pieza nueva|sobre|acerca de)\b/.test(plano);

  if (b && !temaNuevo) {
    const ajustes = SUGERENCIAS_DE_AJUSTE(formato ?? b.formato);

    // "que el título sea …": el texto nuevo se toma tal cual lo escribió la persona.
    const literal = (campo: string) => {
      const hallazgo = new RegExp(`${campo}(?: sea| diga| que diga|:)\\s*`).exec(plano);
      if (!hallazgo) return null;
      return texto.slice(hallazgo.index + hallazgo[0].length).replace(/^["“']|["”'.\s]+$/g, "").trim() || null;
    };
    const titulo = literal("titulo");
    if (titulo) return responder("Listo, cambié el título.", { ...b, contenido: { ...b.contenido, titulo } }, ajustes);
    const cierre = literal("cierre");
    if (cierre) return responder("Listo, cambié el cierre.", { ...b, contenido: { ...b.contenido, cierre } }, ajustes);

    if (formato && formato !== b.formato) {
      const base = contenidoDeEjemplo({ estudio: c.estudio, tema: b.tema, formato, area: b.area, memoria: c.memoria }).contenido;
      const contenido = { ...base, titulo: b.contenido.titulo, cierre: b.contenido.cierre };
      return responder(
        `Lo pasé a ${FORMATOS[formato].toLowerCase()}, con el mismo tema.${formato === "reel" || formato === "historia" ? " Abajo de la vista previa tenés el guion." : ""}`,
        { ...b, formato, contenido },
        SUGERENCIAS_DE_AJUSTE(formato),
      );
    }

    if (/otro titulo|cambia(r|me)? el titulo|titulo (distinto|diferente|nuevo)/.test(plano)) {
      const nuevo = otroTitulo(b.tema, b.contenido.titulo, b.contenido.puntos.length, c.memoria, trato);
      return responder(`Probemos con este título: “${nuevo}”.`, { ...b, contenido: { ...b.contenido, titulo: nuevo } }, ajustes);
    }

    if (/otra version|otra opcion|otra propuesta|de nuevo|otro enfoque|distint|diferente/.test(plano)) {
      const contenido = contenidoDeEjemplo({ estudio: c.estudio, tema: b.tema, formato: b.formato, area: b.area, memoria: c.memoria, anterior: b.contenido }).contenido;
      return responder("Acá va otra versión, con otro título y otro orden.", { ...b, contenido }, ajustes);
    }

    const etiquetas = texto.match(/#[\p{L}\p{N}_]+/gu);
    if (etiquetas && /agreg|sum|pon|inclu/.test(plano)) {
      const hashtags = [...new Set([...b.contenido.hashtags, ...etiquetas])];
      return responder("Sumé esos hashtags.", { ...b, contenido: { ...b.contenido, hashtags } }, ajustes);
    }

    if (/cort|breve|resum|menos texto|aclar|particular|hashtag/.test(plano)) {
      const contenido = aplicarCambios(b.contenido, texto);
      contenido.puntos = contenido.puntos.slice(0, MAX_PUNTOS[b.formato]);
      return responder("Hecho. Mirá cómo quedó.", { ...b, contenido }, ajustes);
    }

    // Con una pieza en curso, solo empiezo otra si me la piden de forma explícita.
    const pideOtra = /^(quiero|quisiera|necesito|haceme|armame|creame|generame|dame|hagamos|armemos)\b.*\b(post|publicacion|carrusel|historia|reel|video|pieza)\b/.test(plano);
    if (!pideOtra) {
      return responder(
        "Eso no lo sé interpretar en modo demo. Acá entiendo pedidos puntuales: acortar, cambiar el título o el cierre, pasar a otro formato, sumar hashtags o hacer otra versión. Con la IA conectada interpreto cualquier pedido.",
        b,
        ajustes,
      );
    }
  }

  const tema = temaDe(texto);
  if (tema.length < 4) {
    return responder(
      trato === "usted"
        ? "¿Sobre qué tema desea publicar? Le dejo algunas ideas que todavía no usó."
        : "¿Sobre qué tema querés publicar? Te dejo algunas ideas que todavía no usaste.",
      b,
      ideas(c),
    );
  }

  const prohibido = temaProhibido(tema, c.estudio.temasProhibidos);
  if (prohibido) {
    return responder(`Ese tema está entre los que la marca decidió no tocar (“${prohibido}”). ¿Probamos con otro?`, b, ideas(c));
  }
  if (revisarTexto(tema, c.estudio.rubro).length > 0) {
    return responder(
      "Así planteado no pasaría el chequeo de cumplimiento: el contenido no puede prometer resultados, hablar de clientes ni compararse con otros. ¿Lo encaramos como un tema general?",
      b,
      ideas(c),
    );
  }

  const elegido = formato ?? "post";
  const area = areaSugerida(tema, c.estudio.areas) ?? c.estudio.areas[0] ?? "";
  const resultado = contenidoDeEjemplo({ estudio: c.estudio, tema, formato: elegido, area, memoria: c.memoria });
  const previas = sobreElMismoTema(tema, c.memoria);
  const partes = [`Listo. Armé ${CON_ARTICULO[elegido]} sobre “${tema}”${area ? ` para ${area}` : ""}.`];
  if (previas.length > 0) {
    partes.push(`Ya había una pieza sobre este tema (${fechaCorta(previas[0].fecha)}), así que le di otro título y otro orden para no repetirla.`);
  }
  if (resultado.origen === "generico") {
    partes.push("Como estoy en modo demo y no tengo un texto preparado para este tema, usé una base general. Con la IA conectada lo redacto a medida.");
  }
  partes.push(trato === "usted" ? "¿Desea ajustar algo?" : "¿Querés ajustar algo?");
  return { ...responder(partes.join(" "), { tema, formato: elegido, area, contenido: resultado.contenido }, SUGERENCIAS_DE_AJUSTE(elegido)), origen: resultado.origen };
}

// Un turno de la conversación con el asistente de contenido.
export async function conversar(c: Charla): Promise<Respuesta> {
  if (!iaDisponible()) return deEjemplo(c);
  try {
    return await conClaude(c);
  } catch (error) {
    console.error("[conversar]", error);
    const respaldo = deEjemplo(c);
    return { ...respaldo, texto: `${motivoDeError(error)} Sigo en modo demo. ${respaldo.texto}` };
  }
}
