import { azar, cerca, definirFondo, hash, n, patron, rect } from "../svg";

// Fibras cortas y suaves, como papel de algodón.
export default definirFondo({
  id: "papel",
  nombre: "Papel",
  categoria: "textura",
  rubros: ["Estudio jurídico", "Educación", "Arte y cultura", "Gastronomía"],
  params: { contraste: { max: 0.6, defecto: 0.3 }, angulo: { min: 0, max: 0, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const r = azar(hash("papel"));
    const t = 220;
    const color = cerca(c.base, 0.1 + 0.25 * p.contraste);
    let fibras = "";
    for (let i = 0; i < 90; i++) {
      const [x, y, a, l] = [r() * t, r() * t, r() * Math.PI, (6 + r() * 14) * p.escala];
      fibras += `<line x1="${n(x)}" y1="${n(y)}" x2="${n(x + Math.cos(a) * l)}" y2="${n(y + Math.sin(a) * l)}" stroke="${color}" stroke-width="1" stroke-opacity="${(0.25 + 0.5 * p.intensidad * r()).toFixed(2)}"/>`;
    }
    return `<defs>${patron(id("p"), t, fibras)}</defs>` + rect(w, h, c.base) + rect(w, h, `url(#${id("p")})`);
  },
});
