// Pedido al modelo de video, armado con lo que la marca definió. Sin texto ni personas nuevas: las letras
// las pone la app con la tipografía de la marca encima del clip.

const limpio = (t: string, max: number) => t.replace(/[\n\r]+/g, " ").trim().slice(0, max);

export function pedidoDeVideo(d: { imagenUrl: string; tema: string; segundos: 5 | 10 }) {
  return {
    image_url: d.imagenUrl,
    prompt: `Movimiento suave y elegante, como una cámara que avanza despacio, con partículas o luz que se desplazan con calma. Tema: ${limpio(d.tema, 120)}. Sin texto, sin letras, sin cambios bruscos.`,
    negative_prompt: "texto, letras, números, logos, marcas de agua, distorsión, parpadeo, cortes bruscos, baja calidad",
    duration: String(d.segundos),
    cfg_scale: 0.5,
  };
}
