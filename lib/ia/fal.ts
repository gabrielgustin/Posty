// Generación de imágenes y video con fal.ai, a través de su cola (los trabajos tardan segundos o
// minutos: se envían, y la pantalla consulta hasta que terminan). Solo corre en el servidor.
//   imagen  → Nano Banana Pro: fondos, ilustraciones y texturas sin texto.
//   edicion → Nano Banana Pro (edición): mejora las fotos propias de la marca.
//   video   → Kling 2.5 Turbo Pro: anima una portada en un clip de 5 o 10 segundos.

const COLA = "https://queue.fal.run";

export const MODELOS_FAL = {
  imagen: "fal-ai/nano-banana-pro",
  edicion: "fal-ai/nano-banana-pro/edit",
  video: "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
} as const;

export type TipoMedio = keyof typeof MODELOS_FAL;
export const TIPOS_MEDIO = Object.keys(MODELOS_FAL) as TipoMedio[];

export const falDisponible = () => Boolean(process.env.FAL_KEY);

// Costo de lista de fal.ai (USD): imagen $0.15 en 1K y 2K; video $0.35 los primeros 5 s y $0.07 por
// cada segundo más. Es la estimación con la que se anota el uso; fal.ai no informa el costo por llamada.
export function costoFal(tipo: TipoMedio, segundos = 5) {
  if (tipo === "video") return 0.35 + Math.max(0, segundos - 5) * 0.07;
  return 0.15;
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

function cabeceras() {
  return { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" };
}

export class ErrorFal extends Error {}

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
    throw new ErrorFal(motivo(respuesta.status));
  }
  const dato = (await respuesta.json()) as { status_url?: string; response_url?: string };
  const trabajo: Trabajo = {
    tipo,
    estado: dato.status_url ?? "",
    resultado: dato.response_url ?? "",
    segundos: tipo === "video" ? (entrada.duration === "10" ? 10 : 5) : undefined,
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
  if (!s.ok) throw new ErrorFal(motivo(s.status));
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

// Dirección del primer archivo del resultado (imagen o video).
export function archivoDe(salida: Record<string, unknown>): string | null {
  const imagenes = salida.images as { url?: string }[] | undefined;
  const video = salida.video as { url?: string } | undefined;
  const url = imagenes?.[0]?.url ?? video?.url ?? null;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}
