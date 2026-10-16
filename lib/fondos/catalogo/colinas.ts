import { cerca, definirFondo, mezclar, onda, rect } from "../svg";

// Colinas en capas abajo del lienzo, en tonos de la marca.
export default definirFondo({
  id: "colinas",
  nombre: "Colinas",
  categoria: "organico",
  rubros: ["Agro y campo", "Turismo y hotelería", "Inmobiliaria"],
  dibujar: ({ c, p, w, h }) => {
    let capas = rect(w, h, c.base);
    for (let i = 0; i < 3; i++) {
      const color = i === 2 ? mezclar(c.base, c.secundario, 0.35 + 0.4 * p.contraste) : cerca(c.base, (0.05 + 0.06 * i) * (0.6 + p.contraste));
      capas += `<path d="${onda(w, h, h * (0.8 + 0.06 * i), 40 * p.escala, w * (1.6 - 0.3 * i), p.angulo / 50 + i * 2, true)}" fill="${color}"/>`;
    }
    return capas;
  },
});
