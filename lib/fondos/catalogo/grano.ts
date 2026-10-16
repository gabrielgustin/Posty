import { azar, cerca, definirFondo, hash, hondo, n, patron, rect } from "../svg";

// Grano fino como de película: puntitos claros y oscuros repartidos en una baldosa que se repite.
export default definirFondo({
  id: "grano",
  nombre: "Grano",
  categoria: "textura",
  params: { contraste: { max: 0.7, defecto: 0.35 }, angulo: { min: 0, max: 0, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const r = azar(hash("grano"));
    const t = 160;
    let puntos = "";
    for (let i = 0; i < 260; i++) {
      const color = i % 2 ? cerca(c.base, 0.15 + 0.3 * p.contraste) : hondo(c.base, 0.15 + 0.3 * p.contraste);
      puntos += `<rect x="${n(r() * t)}" y="${n(r() * t)}" width="${n(1.4 * p.escala)}" height="${n(1.4 * p.escala)}" fill="${color}" fill-opacity="${(0.3 + 0.5 * p.intensidad).toFixed(2)}"/>`;
    }
    return `<defs>${patron(id("p"), t, puntos)}</defs>` + rect(w, h, c.base) + rect(w, h, `url(#${id("p")})`);
  },
});
