import { capa, definirFondo, mezclar, onda, rect } from "../svg";

// Capas de ondas que suben desde abajo, del color base al secundario.
// Las ondas se pasan del lienzo (a los costados y abajo) para que, al moverse, no asome el fondo.
const MARGEN = 80;

export default definirFondo({
  id: "ondas-color",
  nombre: "Ondas de color",
  categoria: "vibrante",
  rubros: ["Turismo y hotelería", "Gastronomía", "Educación"],
  dibujar: ({ c, p, w, h }) => {
    let formas = rect(w, h, c.base);
    for (let i = 0; i < 4; i++) {
      const color = mezclar(c.base, i === 3 ? c.acento : c.secundario, (0.2 + 0.15 * i) * (0.5 + p.contraste));
      formas += capa(`o${i}`, `<g transform="translate(${-MARGEN} 0)"><path d="${onda(w + 2 * MARGEN, h + 80, h * (0.7 + i * 0.07), 26 * p.escala * (1 + p.intensidad), w * (0.7 + i * 0.15), p.angulo / 30 + i, true)}" fill="${color}"/></g>`);
    }
    return formas;
  },
  movimiento: () => ({
    duracion: 7,
    capas: [
      { capa: "o0", dx: 14, dy: 8, ciclosY: 1 },
      { capa: "o1", dx: -22, dy: 10, ciclosY: 1 },
      { capa: "o2", dx: 30, dy: 12, ciclosY: 1 },
      { capa: "o3", dx: -38, dy: 14, ciclosY: 1 },
    ],
  }),
});
