import { cerca, definirFondo, lineal, rect } from "../svg";

// El color de la marca con un degradado casi imperceptible.
export default definirFondo({
  id: "liso-suave",
  nombre: "Liso suave",
  categoria: "minimalista",
  params: { angulo: { defecto: 120 } },
  dibujar: ({ c, p, w, h, id }) =>
    `<defs>${lineal(id("g"), [[0, c.base], [1, cerca(c.base, 0.04 + 0.1 * p.intensidad)]], p.angulo)}</defs>` +
    rect(w, h, `url(#${id("g")})`),
});
