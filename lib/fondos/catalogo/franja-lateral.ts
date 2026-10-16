import { definirFondo, n, rect } from "../svg";

// Una franja vertical del color secundario sobre el borde.
export default definirFondo({
  id: "franja-lateral",
  nombre: "Franja lateral",
  categoria: "minimalista",
  rubros: ["Inmobiliaria", "Arquitectura y construcción", "Tecnología y software"],
  params: { escala: { min: 0.6, max: 1.4, defecto: 1 } },
  dibujar: ({ c, p, w, h }) => {
    const ancho = 34 * p.escala;
    return (
      rect(w, h, c.base) +
      `<rect width="${n(ancho)}" height="${n(h)}" fill="${c.secundario}"/>` +
      `<rect x="${n(ancho)}" width="${n(ancho * 0.35)}" height="${n(h)}" fill="${c.acento}" fill-opacity="${(0.4 + 0.6 * p.intensidad).toFixed(2)}"/>`
    );
  },
});
