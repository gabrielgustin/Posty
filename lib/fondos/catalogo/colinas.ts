import { capa, cerca, definirFondo, mezclar, onda, rect } from "../svg";

// Colinas en capas abajo del lienzo, en tonos de la marca.
// Las colinas se pasan del lienzo (a los costados y abajo) para que, al moverse, no asome el fondo.
const MARGEN = 80;

export default definirFondo({
  id: "colinas",
  nombre: "Colinas",
  categoria: "organico",
  rubros: ["Agro y campo", "Turismo y hotelería", "Inmobiliaria"],
  dibujar: ({ c, p, w, h }) => {
    let capas = rect(w, h, c.base);
    for (let i = 0; i < 3; i++) {
      const color = i === 2 ? mezclar(c.base, c.secundario, 0.35 + 0.4 * p.contraste) : cerca(c.base, (0.05 + 0.06 * i) * (0.6 + p.contraste));
      capas += capa(`c${i}`, `<g transform="translate(${-MARGEN} 0)"><path d="${onda(w + 2 * MARGEN, h + 80, h * (0.8 + 0.06 * i), 40 * p.escala, w * (1.6 - 0.3 * i), p.angulo / 50 + i * 2, true)}" fill="${color}"/></g>`);
    }
    return capas;
  },
  movimiento: () => ({
    duracion: 8,
    capas: [
      { capa: "c0", dx: 12, dy: 5 },
      { capa: "c1", dx: 20, dy: 7 },
      { capa: "c2", dx: 30, dy: 9 },
    ],
  }),
});
