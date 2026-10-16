import { capa, cerca, definirFondo, hondo, lineal, rect } from "../svg";

// Una luz que entra de costado y se apaga hacia el otro lado.
export default definirFondo({
  id: "luz-lateral",
  nombre: "Luz lateral",
  categoria: "elegante",
  params: { angulo: { min: 0, max: 360, defecto: 0 }, contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h, id }) =>
    `<defs>${lineal(id("g"), [[0, cerca(c.base, 0.06 + 0.16 * p.contraste)], [0.55, c.base], [1, hondo(c.base, 0.1 + 0.2 * p.intensidad)]], p.angulo)}</defs>` +
    rect(w, h, c.base) + capa("luz", rect(w, h, `url(#${id("g")})`)),
  movimiento: () => ({ duracion: 8, capas: [{ capa: "luz", opacidad: 0.35 }] }),
});
