import { CATEGORIAS as ESTILOS_FONDO } from "@/lib/fondos/tipos";
import { partirTitulo } from "@/lib/resaltado";
import { z } from "zod";
import { bloqueos, CATEGORIAS, hayBloqueo, revisar, type Alerta } from "@/lib/cumplimiento";
import { guiaDelRubro } from "@/lib/rubros";
import { FORMATOS, type Contenido, type Formato } from "@/lib/tipos";
import { describirContexto } from "@/lib/contexto-mes";
import { contenidoDeEjemplo } from "./ejemplos";
import { iaDisponible, pedirJSON, SIN_USO, sumarUso, motivoDeError, usoDeError, type Avance, type SistemaEnPartes, type Uso } from "./openrouter";
import { masParecida, UMBRAL_REPETIDO } from "./similitud";

export { iaDisponible };
import { describirEjemplos, describirMemoria, describirPerfil, FORMATO_DE_PIEZA, reglasDe } from "./perfil";
import { MAX_PUNTOS, type Resultado, type Solicitud } from "./tipos";

export { MODELO, motivoDeError } from "./openrouter";

export const EsquemaPieza = z.object({
  titulo: z.string(),
  resaltado: z.string(), // una palabra del título para el marcador; vacío si no hay una clara
  estilo: z.string(), // estilo de fondo sugerido (una de CATEGORIAS) o vacío
  imagenUnica: z.boolean(), // publicación especial que merece una imagen creada con IA
  bajada: z.string(),
  puntos: z.array(z.object({ titulo: z.string(), texto: z.string(), rotulo: z.string() })),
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

Que sea de esta marca y de ninguna otra
- Si el perfil trae material propio (preguntas que le hacen, cómo trabaja, errores comunes, datos), es lo mejor para anclar: cada pieza usa al menos un ítem de ahí, con sus palabras, y no repite el mismo ítem dentro del mes.
- Cada pieza se apoya en al menos un ANCLA del perfil, nombrada con sus palabras: un servicio o área, un diferencial, la zona, un paso de cómo trabaja, una pregunta que le hacen o una frase propia. Si el enfoque trae «— ancla: …», usá esa.
- Prueba: si cambiando el nombre de la marca la pieza le sirve a cualquier otra del rubro, reescribila.
- Usá solo los datos que están en el perfil o en lo que la marca contó del mes. Si no tenés un dato, anclá en algo que sí figure (el servicio, la zona, la forma de trabajar). Nunca inventes precios, promociones, años de experiencia, cantidad de clientes, premios, certificaciones ni casos.
- Evitá frases que podría firmar cualquiera: «en el mundo de hoy», «es fundamental/clave/importante», «no te quedes afuera», «te contamos todo lo que tenés que saber», «¿sabías que…?» como apertura, «estamos para ayudarte», «tu mejor versión», «calidad y compromiso», «cada caso es único», «no dudes en consultarnos», «descubrí», «te lo explicamos», «el secreto de…». Tampoco abras con una pregunta retórica ni cierres con una moraleja.
- Un tema ya tratado solo vuelve con un ángulo que no esté en las piezas anteriores (otra pregunta, otro paso, otro error, otro público).`;

export function limpiar(salida: z.infer<typeof EsquemaPieza>, formato: Formato): Contenido {
  const { resaltado, estilo, imagenUnica, ...resto } = salida;
  return {
    ...resto,
    ...(estilo in ESTILOS_FONDO ? { estiloFondo: estilo } : {}),
    ...(imagenUnica && (formato === "post" || formato === "carrusel") ? { imagenUnica: true } : {}),
    // El marcador se descarta si la palabra no está en el título tal cual.
    ...(partirTitulo(salida.titulo, resaltado) ? { resaltado: resaltado.trim() } : {}),
    puntos: salida.puntos.slice(0, MAX_PUNTOS[formato]).map(({ titulo, texto, rotulo }) => ({
      titulo,
      ...(texto.trim() ? { texto } : {}),
      ...(formato === "carrusel" && rotulo.trim() ? { rotulo: rotulo.trim().toUpperCase() } : {}),
    })),
    hashtags: salida.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)),
  };
}

// Lo estable (oficio, reglas, formato y perfil) va primero y se guarda en la caché del proveedor; las
// piezas anteriores cambian con cada pieza del mes, así que van después, fuera de la parte cacheada.
export function sistema(s: Solicitud): SistemaEnPartes {
  return {
    estable: `${OFICIO}

Reglas de cumplimiento del rubro (las que no dicen "recomendación" bloquean: una pieza que las rompe no se puede publicar)
${reglasDe(s.estudio.rubro) || "- Sin reglas especiales."}
Si el tema pedido coincide con un tema prohibido de la marca, escribí igual una pieza general sobre el área, sin tocar lo prohibido.

${FORMATO_DE_PIEZA}

${guiaDelRubro(s.estudio.rubro)}

Perfil de la marca
${describirPerfil(s.estudio)}`,
    variable: `${describirMemoria(s.memoria, s.mes)}`,
  };
}

export function pedido(s: Solicitud, alertas?: Alerta[], repite?: string) {
  const partes = [`Área o servicio: ${s.area}`, `Formato: ${FORMATOS[s.formato].toLowerCase()}`, `Tema: ${s.tema}`];
  const ejemplos = describirEjemplos(s.memoria, s.formato, s.ahorro ? 1 : 3);
  if (ejemplos) partes.push(ejemplos);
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
  if (repite) {
    partes.push(
      `Tu borrador cuenta casi lo mismo que esta pieza ya publicada: «${repite}». Reescribilo con otro ángulo, otro título y otros puntos, sin salirte del tema pedido.`,
    );
  }
  return partes.join("\n\n");
}

async function redactar(
  s: Solicitud,
  alertas?: Alerta[],
  repite?: string,
  alAvanzar?: (avance: Avance) => void,
): Promise<{ contenido: Contenido | null; uso: Uso }> {
  const { dato, uso } = await pedirJSON({
    sistema: sistema(s),
    mensajes: [{ role: "user", content: pedido(s, alertas, repite) }],
    esquema: EsquemaPieza,
    intentos: s.ahorro ? 1 : 2,
    nombre: "pieza",
    maxTokens: 3500,
    etapa: alertas ? "corrigiendo" : repite ? "buscando otro ángulo" : "redactando",
    alAvanzar,
  });
  return { contenido: dato ? limpiar(dato, s.formato) : null, uso };
}

// Devuelve el contenido de una pieza. Usa la IA si hay OPENROUTER_API_KEY en el entorno; si no hay
// clave o la llamada falla, devuelve un texto de ejemplo para que la demo nunca se quede sin respuesta.
// Con ahorro se manda menos memoria; sin ahorro, lo de siempre.
export const MEMORIA_AHORRO = 20;

export async function generarTexto(pedida: Solicitud, alAvanzar?: (avance: Avance) => void): Promise<Resultado> {
  const s = pedida.ahorro ? { ...pedida, memoria: (pedida.memoria ?? []).slice(0, MEMORIA_AHORRO) } : pedida;
  if (!iaDisponible()) return contenidoDeEjemplo(s);

  // El gasto se va acumulando fuera del try: si algo falla a mitad de camino, lo ya cobrado igual se registra.
  let uso: Uso = SIN_USO;
  try {
    const primero = await redactar(s, undefined, undefined, alAvanzar);
    let contenido = primero.contenido;
    uso = primero.uso;
    // Si el borrador no pasa el chequeo, se pide una sola corrección.
    const alertas = contenido ? bloqueos(revisar(contenido, s.estudio.rubro)) : [];
    if (contenido && alertas.length > 0) {
      const segunda = await redactar(s, alertas, undefined, alAvanzar);
      uso = sumarUso(uso, segunda.uso);
      contenido = segunda.contenido ?? contenido;
    }
    // Si cuenta lo mismo que algo ya publicado (por significado, no por palabras), se pide otro ángulo una vez.
    // En el modo ahorro no se compara ni se redacta de nuevo por repetida.
    if (!s.ahorro && contenido && alertas.length === 0 && (s.memoria?.length ?? 0) > 0) {
      try {
        const m = await masParecida(`${contenido.titulo}. ${contenido.bajada}`, s.memoria ?? []);
        uso = sumarUso(uso, m.uso);
        if (m.recuerdo && m.parecido >= UMBRAL_REPETIDO) {
          const otra = await redactar(s, undefined, `${m.recuerdo.tema} — ${m.recuerdo.titulo}`, alAvanzar);
          uso = sumarUso(uso, otra.uso);
          if (otra.contenido && !hayBloqueo(revisar(otra.contenido, s.estudio.rubro))) contenido = otra.contenido;
        }
      } catch (error) {
        // Sin esta revisión la pieza igual sirve: el chequeo de repetidos no debe frenar nada.
        console.error("[generarTexto] repetidos", error);
      }
    }
    if (contenido) return { contenido, origen: "claude", uso };
    return { ...contenidoDeEjemplo(s), aviso: "La IA no pudo redactar esta pieza. Se usó un texto de ejemplo.", uso };
  } catch (error) {
    console.error("[generarTexto]", error);
    const perdido = usoDeError(error);
    return { ...contenidoDeEjemplo(s), aviso: `${motivoDeError(error)} Se usó un texto de ejemplo.`, uso: perdido ? sumarUso(uso, perdido) : uso };
  }
}
