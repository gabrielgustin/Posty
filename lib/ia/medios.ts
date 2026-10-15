import type { Formato } from "@/lib/tipos";

// Pedidos a los modelos de imagen y video, armados con lo que la marca definió. Sin texto ni personas:
// las letras las pone la app con la tipografía de la marca y las caras generadas no son de nadie.

export interface Colores {
  primario: string;
  fondo: string;
  acento: string;
  secundario: string;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
export const coloresValidos = (c: unknown): c is Colores => {
  const x = c as Colores;
  return !!x && [x.primario, x.fondo, x.acento, x.secundario].every((v) => typeof v === "string" && HEX.test(v));
};

const limpio = (t: string, max: number) => t.replace(/[\n\r]+/g, " ").trim().slice(0, max);

export const vertical = (formato: Formato) => formato === "historia" || formato === "reel";

const SIN = "Sin texto, sin letras, sin números, sin logos, sin marcas de agua. Sin personas, sin rostros y sin manos.";

export function pedidoDeFondo(d: { tema: string; rubro: string; formato: Formato; colores: Colores }) {
  return {
    prompt: [
      `Fondo editorial para una publicación de Instagram de una marca del rubro «${limpio(d.rubro, 60)}», sobre el tema «${limpio(d.tema, 120)}».`,
      `Composición limpia y aireada, con zonas tranquilas donde después se va a superponer un título. Que sugiera el tema con objetos, texturas o formas, no con escenas literales.`,
      `Paleta: ${d.colores.primario}, ${d.colores.secundario}, ${d.colores.fondo} y un detalle en ${d.colores.acento}.`,
      `Estilo moderno, cuidado y profesional, con luz suave. ${SIN}`,
    ].join(" "),
    aspect_ratio: vertical(d.formato) ? "9:16" : "4:5",
    resolution: "1K",
    output_format: "jpeg",
    num_images: 1,
  };
}

export function pedidoDeEdicion(d: { fotoUrl: string; rubro: string; formato: Formato; colores: Colores }) {
  return {
    prompt: [
      `Mejorá esta foto para una publicación de Instagram de una marca del rubro «${limpio(d.rubro, 60)}»: corregí la luz y el color, y limpiá lo que distraiga del fondo.`,
      `Mantené lo que muestra la foto tal cual es: no agregues ni quites objetos ni personas. Tonos armoniosos con ${d.colores.primario} y ${d.colores.acento}.`,
      `No agregues texto, logos ni marcas de agua.`,
    ].join(" "),
    image_urls: [d.fotoUrl],
    aspect_ratio: vertical(d.formato) ? "9:16" : "4:5",
    resolution: "1K",
    output_format: "jpeg",
    num_images: 1,
  };
}

export function pedidoDeVideo(d: { imagenUrl: string; tema: string; segundos: 5 | 10 }) {
  return {
    image_url: d.imagenUrl,
    prompt: `Movimiento suave y elegante sobre el fondo, como una cámara que avanza despacio, con partículas o luz que se desplazan con calma. Tema: ${limpio(d.tema, 120)}. Sin texto, sin letras, sin personas, sin cambios bruscos.`,
    negative_prompt: "texto, letras, números, logos, marcas de agua, personas, rostros, manos, distorsión, parpadeo, cortes bruscos, baja calidad",
    duration: String(d.segundos),
    cfg_scale: 0.5,
  };
}
