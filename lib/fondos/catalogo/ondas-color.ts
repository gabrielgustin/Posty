import { definirFondo, mezclar, onda, rect } from "../svg";

// Capas de ondas que suben desde abajo, del color base al secundario.
export default definirFondo({
  id: "ondas-color",
  nombre: "Ondas de color",
  categoria: "vibrante",
  rubros: ["Turismo y hotelería", "Gastronomía", "Educación"],
  dibujar: ({ c, p, w, h }) => {
    let formas = rect(w, h, c.base);
    for (let i = 0; i < 4; i++) {
      const color = mezclar(c.base, i === 3 ? c.acento : c.secundario, (0.2 + 0.15 * i) * (0.5 + p.contraste));
      formas += `<path d="${onda(w, h, h * (0.7 + i * 0.07), 26 * p.escala * (1 + p.intensidad), w * (0.7 + i * 0.15), p.angulo / 30 + i, true)}" fill="${color}"/>`;
    }
    return formas;
  },
});
