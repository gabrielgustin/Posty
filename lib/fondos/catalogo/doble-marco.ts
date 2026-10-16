import { definirFondo, n, rect } from "../svg";

// Dos marcos finos, uno dentro del otro, como un diploma.
export default definirFondo({
  id: "doble-marco",
  nombre: "Doble marco",
  categoria: "elegante",
  rubros: ["Estudio jurídico", "Educación", "Eventos y celebraciones"],
  dibujar: ({ c, p, w, h }) => {
    const marco = (m: number, grosor: number) =>
      `<rect x="${n(m)}" y="${n(m)}" width="${n(w - 2 * m)}" height="${n(h - 2 * m)}" fill="none" stroke="${c.acento}" stroke-width="${n(grosor)}" stroke-opacity="${(0.3 + 0.5 * p.contraste).toFixed(2)}"/>`;
    return rect(w, h, c.base) + marco(30 * p.escala, 3 + 2 * p.intensidad) + marco(46 * p.escala, 1.2);
  },
});
