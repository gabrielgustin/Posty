import { z } from "zod";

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
}

export const SIN_USO: Uso = { costoUsd: 0, tokensEntrada: 0, tokensSalida: 0 };
export const sumarUso = (a: Uso, b: Uso): Uso => ({
  costoUsd: a.costoUsd + b.costoUsd,
  tokensEntrada: a.tokensEntrada + b.tokensEntrada,
  tokensSalida: a.tokensSalida + b.tokensSalida,
});

export class ErrorIA extends Error {
  constructor(
    message: string,
    readonly estado?: number,
  ) {
    super(message);
  }
}

export function motivoDeError(error: unknown) {
  if (error instanceof ErrorIA) return error.message;
  return "No se pudo conectar con la IA.";
}

function mensajeDeEstado(estado: number) {
  if (estado === 401 || estado === 403) return "La clave de OpenRouter no es válida.";
  if (estado === 402) return "La cuenta de OpenRouter se quedó sin crédito.";
  if (estado === 429) return "La IA está recibiendo demasiados pedidos.";
  return `La IA respondió con un error (${estado}).`;
}

interface Respuesta {
  choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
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
    throw new ErrorIA(mensajeDeEstado(respuesta.status), respuesta.status);
  }
  return (await respuesta.json()) as Respuesta;
}

export type ResultadoJSON<T> = { dato: T | null; uso: Uso };

// Pide una respuesta que cumpla un esquema. Si el modelo devuelve algo que no valida, reintenta una
// vez; si vuelve a fallar, devuelve dato en null (quien llama decide el respaldo). Un rechazo del
// modelo también devuelve null.
export async function pedirJSON<E extends z.ZodType>({
  sistema,
  mensajes,
  esquema,
  nombre,
  maxTokens = 8000,
  modelo = MODELO,
}: {
  sistema: string;
  mensajes: MensajeIA[];
  esquema: E;
  nombre: string;
  maxTokens?: number;
  modelo?: string;
}): Promise<ResultadoJSON<z.infer<E>>> {
  const { $schema: _omitido, ...json } = z.toJSONSchema(esquema) as Record<string, unknown>;
  void _omitido;
  let uso = SIN_USO;

  for (let intento = 0; intento < 2; intento++) {
    const r = await llamar({
      model: modelo,
      max_tokens: maxTokens,
      messages: [{ role: "system", content: sistema }, ...mensajes],
      response_format: { type: "json_schema", json_schema: { name: nombre, strict: true, schema: json } },
      // Solo proveedores que respeten el esquema; y que informe el costo real de la llamada.
      provider: { require_parameters: true },
      usage: { include: true },
    });
    uso = sumarUso(uso, {
      costoUsd: r.usage?.cost ?? 0,
      tokensEntrada: r.usage?.prompt_tokens ?? 0,
      tokensSalida: r.usage?.completion_tokens ?? 0,
    });
    const mensaje = r.choices?.[0]?.message;
    if (mensaje?.refusal || r.choices?.[0]?.finish_reason === "content_filter") return { dato: null, uso };
    try {
      const validado = esquema.safeParse(JSON.parse(mensaje?.content ?? ""));
      if (validado.success) return { dato: validado.data, uso };
    } catch {
      // JSON roto o cortado: se reintenta una vez.
    }
  }
  return { dato: null, uso };
}
