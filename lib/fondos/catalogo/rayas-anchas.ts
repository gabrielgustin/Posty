import { cerca, definirFondo, n, patron, rect } from "../svg";

// Rayas anchas inclinadas, en dos tonos cercanos.
export default definirFondo({
  id: "rayas-anchas",
  nombre: "Rayas anchas",
  categoria: "geometrico",
  rubros: ["Moda e indumentaria", "Gastronomía", "Comercio y tiendas"],
  params: { angulo: { defecto: 35 }, contraste: { max: 0.5, defecto: 0.2 } },
  dibujar: ({ c, p, w, h, id }) => {
    const paso = 120 * p.escala;
    const raya = `<rect width="${n(paso / 2)}" height="${n(paso)}" fill="${cerca(c.base, 0.03 + 0.1 * p.contraste)}"/>`;
    return `<defs>${patron(id("p"), paso, raya, p.angulo)}</defs>` + rect(w, h, c.base) + rect(w, h, `url(#${id("p")})`, `fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"`);
  },
});
