import { z } from "zod";
import { ambienteDelRubro } from "@/lib/rubros";
import type { Formato } from "@/lib/tipos";
import { llamarDirecto, MODELO_FONDO_IA, PASOS_FONDO_IA, PRECIO_MEGAPIXEL_FONDO_IA, ErrorFal } from "./fal";
import { pedirJSON, type Uso } from "./openrouter";

// Fondo de portada generado con IA (plan Imparable). Solo corre en el servidor. El navegador nunca manda
// un prompt: manda formato, descripción corta y datos de la marca, y el prompt se arma acá.

export const MODELO_FONDO = MODELO_FONDO_IA;

// Tamaños por formato: hasta 1 megapíxel (precio fijo por imagen) y múltiplos de 16.
export const TAMANOS: Record<Formato, { ancho: number; alto: number }> = {
  post: { ancho: 880, alto: 1104 }, // 4:5
  carrusel: { ancho: 880, alto: 1104 },
  historia: { ancho: 736, alto: 1312 }, // 9:16
  reel: { ancho: 736, alto: 1312 },
};
export const TAMANO_CUADRADO = { ancho: 992, alto: 992 };

export const costoFondo = (ancho: number, alto: number) => ((ancho * alto) / 1_000_000) * PRECIO_MEGAPIXEL_FONDO_IA;

export interface MarcaFondo {
  rubro: string;
  colores: string[]; // hasta 3 colores en #rrggbb
}

const MAX_DESCRIPCION = 300;

// Deja solo palabras y puntuación simple: sin saltos, comillas, llaves ni símbolos que sirvan para colar
// instrucciones sueltas al modelo de imágenes.
export function limpiarDescripcion(texto: unknown) {
  if (typeof texto !== "string") return "";
  return texto
    .replace(/[^\p{L}\p{N} ,.\-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DESCRIPCION)
    .trim();
}

// Nombre aproximado de un color #rrggbb, para que el modelo de imágenes lo entienda mejor que un código.
export function nombreDeColor(hex: string) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return "";
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i], 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 0.08) return l > 0.85 ? "blanco" : l < 0.18 ? "negro" : l > 0.55 ? "gris claro" : "gris oscuro";
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const tono = h < 15 || h >= 345 ? "rojo" : h < 45 ? "naranja" : h < 70 ? "amarillo" : h < 160 ? "verde" : h < 195 ? "turquesa" : h < 255 ? "azul" : h < 290 ? "violeta" : "rosa";
  return `${l > 0.7 ? "" : l < 0.3 ? "oscuro " : ""}${tono}`.replace(/^ /, "") + (l > 0.7 ? " claro" : "");
}

export function promptDeFondo(marca: MarcaFondo, formato: Formato, descripcion: string) {
  const colores = marca.colores.map(nombreDeColor).filter(Boolean).slice(0, 3);
  const rubro = limpiarDescripcion(marca.rubro).slice(0, 80);
  const idea = limpiarDescripcion(descripcion);
  const vertical = formato === "historia" || formato === "reel" ? "vertical 9:16" : "vertical 4:5";
  return [
    `Fondo de ambiente, como una textura suave y desenfocada, para una publicación de redes sociales, composición ${vertical}.`,
    colores.length ? `Paleta de colores: ${colores.join(", ")}.` : "",
    rubro ? `Ambiente acorde a una marca del rubro ${rubro}: ${ambienteDelRubro(marca.rubro)}.` : "",
    idea ? `Inspiración: ${idea}.` : "",
    "Dejá el centro y buena parte de la imagen despejados y de tono parejo, para poder escribir texto encima.",
    "Estilo limpio, iluminación suave. Sin texto, letras, números, logos, marcas ni personas.",
    "Nada de papeles, documentos, libros, carteles, pantallas ni objetos con escritura.",
  ]
    .filter(Boolean)
    .join(" ");
}

export interface FondoGenerado {
  bytes: ArrayBuffer;
  tipo: "image/jpeg" | "image/png" | "image/webp";
  semilla: number;
  costoUsd: number;
}

const MAX_BYTES = 6 * 1024 * 1024;
const TIPOS = ["image/jpeg", "image/png", "image/webp"] as const;
export const EXTENSION: Record<FondoGenerado["tipo"], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function generarFondo(prompt: string, formato: Formato, tamano = TAMANOS[formato]): Promise<FondoGenerado> {
  const semilla = Math.floor(Math.random() * 2_000_000_000);
  const salida = await llamarDirecto(
    MODELO_FONDO,
    {
      prompt,
      image_size: { width: tamano.ancho, height: tamano.alto },
      num_inference_steps: PASOS_FONDO_IA,
      num_images: 1,
      enable_safety_checker: true,
      output_format: "webp",
      seed: semilla,
    },
    25_000,
  );
  const imagen = (salida.images as { url?: unknown }[] | undefined)?.[0];
  const url = typeof imagen?.url === "string" ? imagen.url : "";
  if (!url.startsWith("https://")) throw new ErrorFal("El servicio no devolvió ninguna imagen.");
  const costoUsd = costoFondo(tamano.ancho, tamano.alto);

  const descarga = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!descarga.ok) throw new ErrorFal("No pudimos traer la imagen generada.");
  const tipo = (descarga.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!(TIPOS as readonly string[]).includes(tipo)) throw new ErrorFal("El servicio devolvió un archivo que no es una imagen.");
  const largo = Number(descarga.headers.get("content-length") ?? 0);
  if (largo > MAX_BYTES) throw new ErrorFal("La imagen generada es demasiado grande.");
  const bytes = await descarga.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES || bytes.byteLength < 200) throw new ErrorFal("La imagen generada no es válida.");
  const semillaReal = typeof salida.seed === "number" ? salida.seed : semilla;
  return { bytes, tipo: tipo as FondoGenerado["tipo"], semilla: semillaReal, costoUsd };
}

export const dataUrlDe = (bytes: ArrayBuffer, tipo: string) => `data:${tipo};base64,${Buffer.from(bytes).toString("base64")}`;

// ── Revisión con Haiku ───────────────────────────────────────────────────────
export const EsquemaRevision = z.object({
  apto: z.boolean(),
  texto: z.boolean(),
  marcas: z.boolean(),
  caras: z.boolean(),
  contrasteParaTexto: z.boolean(),
  tono: z.enum(["claro", "oscuro", "mixto"]),
  motivo: z.string(),
});
export type Revision = z.infer<typeof EsquemaRevision>;

// Aunque el modelo diga "apto", se rechaza si vio texto, marcas o caras, o si no hay lugar para escribir.
export const aprobada = (r: Revision) => r.apto && !r.texto && !r.marcas && !r.caras && r.contrasteParaTexto;

export async function revisarFondo(dataUrl: string): Promise<{ revision: Revision | null; uso: Uso }> {
  const { dato, uso } = await pedirJSON({
    sistema:
      "Revisás fondos de portada para publicaciones de redes sociales, antes de poner texto encima. Respondé en español. Marcá texto=true si hay cualquier letra, número o símbolo legible; marcas=true si hay logos o marcas reconocibles; caras=true si hay personas o caras (sobre todo si están deformes); contrasteParaTexto=true solo si el centro está despejado y parejo, de modo que un texto grande se lea bien (false si el centro está muy cargado o con mucho detalle). tono es el tono general de la imagen. apto=true solo si no hay texto, marcas ni caras y el centro sirve para escribir. motivo: una frase corta de hasta 120 caracteres.",
    mensajes: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: dataUrl } },
          { type: "text", text: "Revisá este fondo." },
        ],
      },
    ],
    esquema: EsquemaRevision,
    nombre: "revision_fondo",
    maxTokens: 400,
  });
  return { revision: dato ? { ...dato, motivo: dato.motivo.slice(0, 160) } : null, uso };
}
