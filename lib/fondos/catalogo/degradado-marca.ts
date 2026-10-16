import { definirFondo, lineal, mezclar, rect } from "../svg";

// Degradado lineal del color base hacia el secundario de la marca.
export default definirFondo({
  id: "degradado-marca",
  nombre: "Degradado de marca",
  categoria: "vibrante",
  params: { angulo: { defecto: 135 }, contraste: { defecto: 0.6 } },
  dibujar: ({ c, p, w, h, id }) =>
    `<defs>${lineal(id("g"), [[0, c.base], [0.45, c.base], [1, mezclar(c.base, c.secundario, 0.3 + 0.6 * p.contraste)]], p.angulo)}</defs>` +
    rect(w, h, `url(#${id("g")})`),
});
