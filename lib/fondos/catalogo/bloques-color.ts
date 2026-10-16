import { definirFondo, n, rect } from "../svg";

// Bloques de los colores de la marca en el borde superior, como una paleta.
export default definirFondo({
  id: "bloques-color",
  nombre: "Bloques de color",
  categoria: "vibrante",
  rubros: ["Comercio y tiendas", "Diseño y decoración", "Arte y cultura"],
  params: { escala: { min: 0.6, max: 1.4, defecto: 1 } },
  dibujar: ({ c, p, w, h }) => {
    const alto = 26 * p.escala;
    const colores = [c.secundario, c.acento, c.fondo, c.primario].filter((color) => color.toUpperCase() !== c.base.toUpperCase());
    const ancho = w / colores.length;
    return (
      rect(w, h, c.base) +
      colores.map((color, i) => `<rect x="${n(i * ancho)}" width="${n(ancho + 1)}" height="${n(alto)}" fill="${color}"/>`).join("") +
      colores
        .map((color, i) => `<rect x="${n(w - (i + 1) * ancho)}" y="${n(h - alto)}" width="${n(ancho + 1)}" height="${n(alto)}" fill="${color}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`)
        .join("")
    );
  },
});
