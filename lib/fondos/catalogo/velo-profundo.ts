import { definirFondo, hondo, lineal, cerca, rect } from "../svg";

// Degradado profundo del color base, con un brillo tenue arriba.
export default definirFondo({
  id: "velo-profundo",
  nombre: "Velo profundo",
  categoria: "elegante",
  params: { angulo: { min: 60, max: 120, defecto: 90 } },
  dibujar: ({ c, p, w, h, id }) =>
    `<defs>${lineal(id("g"), [[0, cerca(c.base, 0.06 + 0.1 * p.contraste)], [0.4, c.base], [1, hondo(c.base, 0.15 + 0.3 * p.intensidad)]], p.angulo)}</defs>` +
    rect(w, h, `url(#${id("g")})`),
});
