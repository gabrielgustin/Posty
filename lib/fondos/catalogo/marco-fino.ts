import { definirFondo, n, rect } from "../svg";

// Un marco fino en el color de acento, como una tarjeta.
export default definirFondo({
  id: "marco-fino",
  nombre: "Marco fino",
  categoria: "minimalista",
  rubros: ["Estudio jurídico", "Estudio contable", "Consultoría y negocios", "Seguros y finanzas"],
  params: { escala: { min: 0.6, max: 1.6, defecto: 1 } },
  dibujar: ({ c, p, w, h }) => {
    const m = 40 * p.escala;
    return (
      rect(w, h, c.base) +
      `<rect x="${n(m)}" y="${n(m)}" width="${n(w - 2 * m)}" height="${n(h - 2 * m)}" fill="none" stroke="${c.acento}" stroke-width="${n(2 + 3 * p.intensidad)}" stroke-opacity="${(0.35 + 0.5 * p.contraste).toFixed(2)}"/>`
    );
  },
});
