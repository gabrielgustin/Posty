import { z } from "zod";
import { anotarError, anotarInvalida } from "./errores";

// Única puerta de salida hacia los modelos de texto: OpenRouter (API compatible con la de OpenAI).
// Las rutas de /api y lib/ia hablan con esta capa y no con un proveedor puntual, así que cambiar de
// modelo es cambiar un texto. Solo corre en el servidor: la clave nunca llega al navegador.

// Claude Haiku 5.5: propuesta del mes, piezas, ajustes, mini chat y lectura de imágenes guía.
export const MODELO = process.env.OPENROUTER_MODELO_TEXTO || "anthropic/claude-haiku-5.5";

const URL_API = "https://openrouter.ai/api/v1/chat/completions";
const ESPERA_MAXIMA_MS = 90_000;

export const iaDisponible = () => Boolean(process.env.OPENROUTER_API_KEY);

export type Parte = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface MensajeIA {
  role: "user" | "assistant";
  content: string | Parte[];
}

// Lo que costó una llamada, tal como lo informa OpenRouter.
export interface Uso {
  costoUsd: number;
  tokensEntrada: number;
  tokensSalida: number;
  // Tokens de entrada leídos de la caché (más baratos) y escritos en ella, si el proveedor los informó.
  tokensCache?: number;
  tokensEscrituraCache?: number;
  // Id de la respuesta en el proveedor y cuánto tardó la llamada (ms), para poder rastrearla después.
  idProveedor?: string;
  duracionMs?: number;
}

export const SIN_USO: Uso = { costoUsd: 0, tokensEntrada: 0, tokensSalida: 0 };

// Si una llamada falla después de haber gastado (un primer intento ya cobrado y un segundo que se corta),
// el error lleva lo gastado hasta ahí para que quien llama pueda registrarlo.
export const usoDeError = (error: unknown): Uso | undefined => (error as { uso?: Uso } | null)?.uso;
const suma = (a?: number, b?: number) => (a || b ? (a ?? 0) + (b ?? 0) : undefined);
export const sumarUso = (a: Uso, b: Uso): Uso => ({
  costoUsd: a.costoUsd + b.costoUsd,
  tokensEntrada: a.tokensEntrada + b.tokensEntrada,
  tokensSalida: a.tokensSalida + b.tokensSalida,
  tokensCache: suma(a.tokensCache, b.tokensCache),
  tokensEscrituraCache: suma(a.tokensEscrituraCache, b.tokensEscrituraCache),
  idProveedor: b.idProveedor ?? a.idProveedor,
  duracionMs: suma(a.duracionMs, b.duracionMs),
});

// El mensaje de sistema puede ir en dos partes: lo estable y largo (se guarda en la caché del proveedor,
// así las piezas siguientes del mes lo leen casi gratis) y lo que cambia. Claude en caché necesita un
// mínimo de tokens (512 en Haiku 5.5); por debajo de eso no se marca y va como texto simple.
export interface SistemaEnPartes {
  estable: string;
  variable?: string;
}
export const MIN_CARACTERES_CACHE = 2500; // ≈ 700 tokens en español: por encima del mínimo de Haiku 5.5

export type MensajeSistema = { role: "system"; content: string | { type: "text"; text: string; cache_control?: { type: "ephemeral" } }[] };

export function mensajeDeSistema(sistema: string | SistemaEnPartes): MensajeSistema {
  if (typeof sistema === "string") return { role: "system", content: sistema };
  if (sistema.estable.length < MIN_CARACTERES_CACHE) {
    return { role: "system", content: [sistema.estable, sistema.variable].filter(Boolean).join("\n\n") };
  }
  const partes: { type: "text"; text: string; cache_control?: { type: "ephemeral" } }[] = [
    { type: "text", text: sistema.estable, cache_control: { type: "ephemeral" } },
  ];
  if (sistema.variable) partes.push({ type: "text", text: sistema.variable });
  return { role: "system", content: partes };
}

export class ErrorIA extends Error {
  constructor(
    message: string,
    readonly estado?: number,
  ) {
    super(message);
    this.name = "ErrorIA";
  }
}

export function motivoDeError(error: unknown) {
  if (error instanceof ErrorIA) return error.message;
  return "No se pudo conectar con la IA.";
}

// `motivo` es lo que informa OpenRouter (nunca incluye la clave); en 401/403 se muestra para ubicar el problema.
function mensajeDeEstado(estado: number, motivo?: string) {
  if (estado === 401 || estado === 403) return `OpenRouter rechazó la clave (${estado}${motivo ? `: ${motivo.slice(0, 160)}` : ""}).`;
  if (estado === 402) return "La cuenta de OpenRouter se quedó sin crédito.";
  if (estado === 429) return "La IA está recibiendo demasiados pedidos.";
  return `La IA respondió con un error (${estado}).`;
}

interface Respuesta {
  id?: string;
  choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
    prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  };
  error?: { message?: string };
}

async function llamar(cuerpo: unknown): Promise<Respuesta> {
  const respuesta = await fetch(URL_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://www.posty.com.ar",
      "X-Title": "Posty",
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  });
  if (!respuesta.ok) {
    const detalle = (await respuesta.json().catch(() => null)) as Respuesta | null;
    console.error("[openrouter]", respuesta.status, detalle?.error?.message);
    throw new ErrorIA(mensajeDeEstado(respuesta.status, detalle?.error?.message), respuesta.status);
  }
  return (await respuesta.json()) as Respuesta;
}

// Avance de una respuesta que se está escribiendo: cuántos tokens lleva (aproximado) y en qué etapa va.
export interface Avance {
  etapa: string;
  tokens: number;
}

// Igual que `llamar`, pero pidiendo la respuesta en flujo para poder mostrar cuánto lleva escrito.
// Junta los pedazos y devuelve lo mismo que una respuesta completa.
async function llamarEnFlujo(cuerpo: Record<string, unknown>, alLeer: (caracteres: number) => void): Promise<Respuesta> {
  const respuesta = await fetch(URL_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://www.posty.com.ar",
      "X-Title": "Posty",
    },
    body: JSON.stringify({ ...cuerpo, stream: true, stream_options: { include_usage: true } }),
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  });
  if (!respuesta.ok || !respuesta.body) {
    const detalle = (await respuesta.json().catch(() => null)) as Respuesta | null;
    console.error("[openrouter]", respuesta.status, detalle?.error?.message);
    throw new ErrorIA(mensajeDeEstado(respuesta.status, detalle?.error?.message), respuesta.status);
  }

  let contenido = "";
  let rechazo = "";
  let fin: string | undefined;
  let usage: Respuesta["usage"];
  let idProveedor: string | undefined;
  const lector = respuesta.body.getReader();
  const decodificador = new TextDecoder();
  let resto = "";

  // Una línea del flujo; las que empiezan con ":" son avisos de que el proveedor sigue trabajando.
  const procesar = (linea: string) => {
    if (!linea.startsWith("data:")) return;
    const dato = linea.slice(5).trim();
    if (!dato || dato === "[DONE]") return;
    let trozo: (Respuesta & { choices?: { delta?: { content?: string; refusal?: string }; finish_reason?: string }[] }) | null = null;
    try {
      trozo = JSON.parse(dato);
    } catch {
      return;
    }
    if (trozo?.error) {
      console.error("[openrouter] flujo", trozo.error.message);
      throw new ErrorIA("La IA se cortó mientras escribía.");
    }
    if (!idProveedor && typeof trozo?.id === "string") idProveedor = trozo.id;
    const delta = trozo?.choices?.[0]?.delta;
    if (delta?.content) contenido += delta.content;
    if (delta?.refusal) rechazo += delta.refusal;
    if (trozo?.choices?.[0]?.finish_reason) fin = trozo.choices[0].finish_reason;
    if (trozo?.usage) usage = trozo.usage;
    if (delta?.content) alLeer(contenido.length);
  };

  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    resto += decodificador.decode(value, { stream: true });
    const lineas = resto.split("\n");
    resto = lineas.pop() ?? "";
    for (const linea of lineas) procesar(linea);
  }
  resto += decodificador.decode();
  if (resto) procesar(resto);
  return { id: idProveedor, choices: [{ message: { content: contenido, refusal: rechazo || null }, finish_reason: fin }], usage };
}

// Precio de respaldo (USD por millón de tokens de Claude Haiku 5.5) para cuando OpenRouter no informa el costo.
const PRECIO_ENTRADA = Number(process.env.OPENROUTER_PRECIO_ENTRADA) || 0.1;
const PRECIO_SALIDA = Number(process.env.OPENROUTER_PRECIO_SALIDA) || 0.5;
const PRECIO_CACHE_LECTURA = 0.01;
const PRECIO_CACHE_ESCRITURA = 0.125;

export function usoDe(usage: Respuesta["usage"]): Uso {
  const tokensEntrada = usage?.prompt_tokens ?? 0;
  const tokensSalida = usage?.completion_tokens ?? 0;
  const leidos = usage?.prompt_tokens_details?.cached_tokens ?? 0;
  const escritos = usage?.prompt_tokens_details?.cache_write_tokens ?? 0;
  let costoUsd = usage?.cost ?? 0;
  if (!(costoUsd > 0)) {
    // Sin costo informado se estima por tokens; el aviso deja ver qué mandó OpenRouter.
    console.warn("[openrouter] sin costo informado, se estima por tokens", JSON.stringify(usage ?? null));
    // Las lecturas y escrituras de caché tienen su propio precio; el resto de la entrada, el normal.
    const normales = Math.max(0, tokensEntrada - leidos - escritos);
    costoUsd = (normales * PRECIO_ENTRADA + leidos * PRECIO_CACHE_LECTURA + escritos * PRECIO_CACHE_ESCRITURA + tokensSalida * PRECIO_SALIDA) / 1_000_000;
  }
  return { costoUsd, tokensEntrada, tokensSalida, tokensCache: leidos || undefined, tokensEscrituraCache: escritos || undefined };
}

export type ResultadoJSON<T> = { dato: T | null; uso: Uso };

// Pide una respuesta que cumpla un esquema. Si el modelo devuelve algo que no valida, reintenta una
// vez (salvo que se pida `intentos: 1`); si vuelve a fallar, devuelve dato en null (quien llama decide el respaldo). Un rechazo del
// modelo también devuelve null.
export async function pedirJSON<E extends z.ZodType>({
  sistema,
  mensajes,
  esquema,
  nombre,
  maxTokens = 4000,
  modelo = MODELO,
  etapa = "escribiendo",
  alAvanzar,
  intentos = 2,
}: {
  sistema: string | SistemaEnPartes;
  mensajes: MensajeIA[];
  esquema: E;
  nombre: string;
  maxTokens?: number;
  modelo?: string;
  // Con `alAvanzar` la respuesta se lee en flujo y se avisa cuánto lleva escrito.
  etapa?: string;
  alAvanzar?: (avance: Avance) => void;
  // Cuántas veces se pide si la respuesta no valida (2 por defecto; 1 en el modo ahorro).
  intentos?: number;
}): Promise<ResultadoJSON<z.infer<E>>> {
  const { $schema: _omitido, ...json } = z.toJSONSchema(esquema) as Record<string, unknown>;
  void _omitido;
  let uso = SIN_USO;
  let ultimoMs = 0;

  try {
    for (let intento = 0; intento < Math.max(1, intentos); intento++) {
      const pedido = {
        model: modelo,
        max_tokens: maxTokens,
        messages: [mensajeDeSistema(sistema), ...mensajes],
        response_format: { type: "json_schema", json_schema: { name: nombre, strict: true, schema: json } },
        // Solo proveedores que respeten el esquema; y que informe el costo real de la llamada.
        provider: { require_parameters: true },
        usage: { include: true },
      };
      const etapaActual = intento === 0 ? etapa : `${etapa} (reintento)`;
      alAvanzar?.({ etapa: etapaActual, tokens: 0 });
      const inicio = Date.now();
      let r: Respuesta;
      try {
        r = alAvanzar
          ? await llamarEnFlujo(pedido, (caracteres) => alAvanzar({ etapa: etapaActual, tokens: Math.round(caracteres / 3.2) }))
          : await llamar(pedido);
      } catch (error) {
        anotarError(error, { ms: Date.now() - inicio, modelo });
        throw error;
      }
      ultimoMs = Date.now() - inicio;
      uso = sumarUso(uso, { ...usoDe(r.usage), idProveedor: r.id, duracionMs: ultimoMs });
      const mensaje = r.choices?.[0]?.message;
      if (mensaje?.refusal || r.choices?.[0]?.finish_reason === "content_filter") {
        anotarInvalida(ultimoMs, modelo);
        return { dato: null, uso };
      }
      try {
        const validado = esquema.safeParse(JSON.parse(mensaje?.content ?? ""));
        if (validado.success) return { dato: validado.data, uso };
      } catch {
        // JSON roto o cortado: se reintenta una vez.
      }
    }
  } catch (error) {
    if (error instanceof Error) (error as Error & { uso?: Uso }).uso = uso;
    throw error;
  }
  anotarInvalida(ultimoMs, modelo);
  return { dato: null, uso };
}

// ── Embeddings (voyage-4) ────────────────────────────────────────────────────
// Convierten textos en vectores para compararlos por significado: sirven para elegir la foto que va con
// un tema y para detectar piezas que repiten algo ya publicado.
export const MODELO_EMBEDDINGS = process.env.OPENROUTER_MODELO_EMBEDDINGS || "voyageai/voyage-4";

export async function embeber(textos: string[]): Promise<{ vectores: number[][]; uso: Uso }> {
  if (textos.length === 0) return { vectores: [], uso: SIN_USO };
  const inicio = Date.now();
  try {
    return await embeberSinRegistro(textos);
  } catch (error) {
    anotarError(error, { ms: Date.now() - inicio, modelo: MODELO_EMBEDDINGS });
    throw error;
  }
}

async function embeberSinRegistro(textos: string[]): Promise<{ vectores: number[][]; uso: Uso }> {
  const respuesta = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://www.posty.com.ar",
      "X-Title": "Posty",
    },
    body: JSON.stringify({ model: MODELO_EMBEDDINGS, input: textos.map((t) => t.slice(0, 2000)) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!respuesta.ok) {
    console.error("[openrouter] embeddings", respuesta.status, await respuesta.text().catch(() => ""));
    throw new ErrorIA(mensajeDeEstado(respuesta.status), respuesta.status);
  }
  const dato = (await respuesta.json()) as {
    data?: { index: number; embedding: number[] }[];
    usage?: { prompt_tokens?: number; total_tokens?: number; cost?: number };
  };
  const vectores = [...(dato.data ?? [])].sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectores.length !== textos.length) throw new ErrorIA("La IA devolvió una respuesta inesperada.");
  return {
    vectores,
    uso: { costoUsd: dato.usage?.cost ?? 0, tokensEntrada: dato.usage?.prompt_tokens ?? dato.usage?.total_tokens ?? 0, tokensSalida: 0 },
  };
}

export function coseno(a: number[], b: number[]) {
  let punto = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    punto += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? punto / Math.sqrt(na * nb) : 0;
}
