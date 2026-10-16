import { cerca, definirFondo, n, rect } from "../svg";

// Dos tonos de la marca separados por una diagonal.
export default definirFondo({
  id: "diagonal-dividida",
  nombre: "Diagonal dividida",
  categoria: "minimalista",
  params: { angulo: { min: 0, max: 60, defecto: 18 }, contraste: { max: 0.6, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const caida = Math.tan((p.angulo * Math.PI) / 180) * w;
    const y = h * 0.62;
    return (
      rect(w, h, c.base) +
      `<path d="M0 ${n(y)}L${n(w)} ${n(y - caida)}L${n(w)} ${n(h)}L0 ${n(h)}Z" fill="${cerca(c.base, 0.05 + 0.12 * p.contraste)}"/>`
    );
  },
});
