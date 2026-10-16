import { cerca, definirFondo, lineal, n, patron, rect } from "../svg";

// Rayado diagonal denso que se desvanece hacia arriba, como un grabado.
export default definirFondo({
  id: "trama-diagonal",
  nombre: "Grabado",
  categoria: "textura",
  rubros: ["Estudio contable", "Seguros y finanzas", "Industria y producción"],
  params: { angulo: { min: 20, max: 70, defecto: 45 }, contraste: { max: 0.6, defecto: 0.3 } },
  dibujar: ({ c, p, w, h, id }) => {
    const t = 7 * p.escala;
    const linea = `<line x1="0" y1="0" x2="0" y2="${n(t)}" stroke="${cerca(c.base, 0.1 + 0.25 * p.contraste)}" stroke-width="1.2"/>`;
    return (
      `<defs>${patron(id("p"), t, linea, p.angulo)}${lineal(id("g"), [[0, c.base], [1, c.base, 0.1 + 0.5 * (1 - p.intensidad)]], 90)}</defs>` +
      rect(w, h, c.base) +
      rect(w, h, `url(#${id("p")})`) +
      rect(w, h, `url(#${id("g")})`)
    );
  },
});
