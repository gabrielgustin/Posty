// Video con fal.ai, a través de su cola (los trabajos tardan minutos: se envían, y la pantalla consulta
// hasta que terminan). Solo corre en el servidor.
//   video → Kling 2.5 Turbo Pro: anima una imagen (una foto de la marca o su fondo) en un clip de
//           5 o 10 segundos, que es el fondo del reel.

const COLA = "https://queue.fal.run";

export const MODELOS_FAL = {
  video: "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
} as const;

// A confirmar: id del modelo, parámetros y precio del fondo de portada, todo junto para corregirlo en un
// solo lugar. Verificado en la documentación pública de fal.ai (fal-ai/z-image/turbo): acepta prompt,
// image_size (enum o { width, height }), num_inference_steps (8 por defecto), seed, enable_safety_checker,
// output_format (jpeg|png|webp) y num_images. NO acepta negative_prompt. Precio: US$ 0,005 por megapíxel.
export const MODELO_FONDO_IA = "fal-ai/z-image/turbo"; // A confirmar
export const PRECIO_MEGAPIXEL_FONDO_IA = 0.005; // A confirmar (USD por megapíxel)
export const PASOS_FONDO_IA = 8; // A confirmar

export type TipoMedio = keyof typeof MODELOS_FAL;
export const TIPOS_MEDIO = Object.keys(MODELOS_FAL) as TipoMedio[];

export const falDisponible = () => Boolean(process.env.FAL_KEY);

// Costo de lista de fal.ai (USD): $0.35 los primeros 5 s y $0.07 por cada segundo más. Es la estimación
// con la que se anota el uso; fal.ai no informa el costo por llamada.
export function costoFal(segundos = 5) {
  return 0.35 + Math.max(0, segundos - 5) * 0.07;
}

// Lo que se guarda para consultar un trabajo. Viaja por el navegador, así que solo se aceptan
// direcciones de la cola de fal.ai con la forma exacta que devuelve el envío.
export interface Trabajo {
  tipo: TipoMedio;
  estado: string;
  resultado: string;
  segundos?: number;
}

const FORMA = /^https:\/\/queue\.fal\.run\/fal-ai\/[A-Za-z0-9._/-]+\/requests\/[0-9a-f-]{36}/;

export function trabajoValido(dato: unknown): dato is Trabajo {
  const t = dato as Trabajo;
  return (
    typeof t === "object" &&
    t !== null &&
    TIPOS_MEDIO.includes(t.tipo) &&
    typeof t.estado === "string" &&
    FORMA.test(t.estado) &&
    t.estado.endsWith("/status") &&
    typeof t.resultado === "string" &&
    FORMA.test(t.resultado) &&
    !t.resultado.endsWith("/status") &&
    (t.segundos === undefined || t.segundos === 5 || t.segundos === 10)
  );
}

const ID_PEDIDO = /\/requests\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

// El identificador del pedido en fal.ai (uuid) que está dentro de las direcciones del trabajo. Las dos
// direcciones (estado y resultado) tienen que nombrar el mismo pedido: así el navegador no puede consultar
// uno ajeno con la dirección de otro. Devuelve null si no coinciden o no hay.
export function pedidoDe(trabajo: Pick<Trabajo, "estado" | "resultado">): string | null {
  const a = ID_PEDIDO.exec(trabajo.estado)?.[1]?.toLowerCase();
  const b = ID_PEDIDO.exec(trabajo.resultado)?.[1]?.toLowerCase();
  return a && a === b ? a : null;
}

function cabeceras() {
  return { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" };
}

export class ErrorFal extends Error {
  constructor(
    message: string,
    readonly estado?: number,
  ) {
    super(message);
    this.name = "ErrorFal";
  }
}

function motivo(estado: number) {
  if (estado === 401 || estado === 403) return "La clave de fal.ai no es válida o no tiene crédito.";
  if (estado === 429) return "El servicio de imágenes está recibiendo demasiados pedidos.";
  return `El servicio de imágenes respondió con un error (${estado}).`;
}

export async function enviarTrabajo(tipo: TipoMedio, entrada: Record<string, unknown>): Promise<Trabajo> {
  const respuesta = await fetch(`${COLA}/${MODELOS_FAL[tipo]}`, {
    method: "POST",
    headers: cabeceras(),
    body: JSON.stringify(entrada),
    signal: AbortSignal.timeout(30_000),
  });
  if (!respuesta.ok) {
    console.error("[fal] envío", respuesta.status, await respuesta.text().catch(() => ""));
    throw new ErrorFal(motivo(respuesta.status), respuesta.status);
  }
  const dato = (await respuesta.json()) as { status_url?: string; response_url?: string };
  const trabajo: Trabajo = {
    tipo,
    estado: dato.status_url ?? "",
    resultado: dato.response_url ?? "",
    segundos: entrada.duration === "10" ? 10 : 5,
  };
  if (!trabajoValido(trabajo)) throw new ErrorFal("El servicio de imágenes devolvió una respuesta inesperada.");
  return trabajo;
}

export type EstadoTrabajo =
  | { estado: "esperando" | "armando" }
  | { estado: "listo"; salida: Record<string, unknown> }
  | { estado: "fallo"; aviso: string };

export async function consultarTrabajo(trabajo: Trabajo): Promise<EstadoTrabajo> {
  const s = await fetch(trabajo.estado, { headers: cabeceras(), signal: AbortSignal.timeout(20_000) });
  if (!s.ok) throw new ErrorFal(motivo(s.status), s.status);
  const { status } = (await s.json()) as { status?: string };
  if (status === "IN_QUEUE") return { estado: "esperando" };
  if (status !== "COMPLETED") return { estado: "armando" };

  const r = await fetch(trabajo.resultado, { headers: cabeceras(), signal: AbortSignal.timeout(20_000) });
  if (!r.ok) {
    console.error("[fal] resultado", r.status, await r.text().catch(() => ""));
    return { estado: "fallo", aviso: "No se pudo generar. Probá de nuevo." };
  }
  return { estado: "listo", salida: (await r.json()) as Record<string, unknown> };
}

// Dirección del video del resultado.
export function archivoDe(salida: Record<string, unknown>): string | null {
  const video = salida.video as { url?: string } | undefined;
  const url = video?.url ?? null;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

// ── Llamada directa (sin cola) ───────────────────────────────────────────────
// Para modelos rápidos (segundos) como el del fondo de portada: se llama a fal.run y la respuesta trae
// la imagen. Reusa las mismas cabeceras y errores que la cola.
export async function llamarDirecto(modelo: string, cuerpo: Record<string, unknown>, esperaMs: number): Promise<Record<string, unknown>> {
  const respuesta = await fetch(`https://fal.run/${modelo}`, {
    method: "POST",
    headers: cabeceras(),
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(esperaMs),
  });
  if (!respuesta.ok) {
    console.error("[fal] directo", respuesta.status, await respuesta.text().catch(() => ""));
    throw new ErrorFal(motivo(respuesta.status), respuesta.status);
  }
  const dato = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
  if (!dato || typeof dato !== "object") throw new ErrorFal("El servicio de imágenes devolvió una respuesta inesperada.");
  return dato;
}
