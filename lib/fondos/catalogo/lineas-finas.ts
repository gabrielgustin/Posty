import { cerca, definirFondo, n, patron, rect } from "../svg";

// Rayado diagonal muy fino, apenas visible.
export default definirFondo({
  id: "lineas-finas",
  nombre: "Líneas finas",
  categoria: "elegante",
  rubros: ["Estudio jurídico", "Estudio contable", "Seguros y finanzas"],
  params: { angulo: { defecto: 45 }, contraste: { max: 0.6, defecto: 0.3 } },
  dibujar: ({ c, p, w, h, id }) => {
    const paso = 22 * p.escala;
    const linea = `<line x1="0" y1="0" x2="0" y2="${n(paso)}" stroke="${cerca(c.base, 0.1 + 0.2 * p.contraste)}" stroke-width="${n(1 + p.intensidad)}"/>`;
    return `<defs>${patron(id("p"), paso, linea, p.angulo)}</defs>` + rect(w, h, c.base) + rect(w, h, `url(#${id("p")})`);
  },
});
