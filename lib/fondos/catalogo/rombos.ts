import { capa, cerca, definirFondo, n, patron, rect, rectGrande } from "../svg";

// Rombos encadenados, como un tejido.
export default definirFondo({
  id: "rombos",
  nombre: "Rombos",
  categoria: "geometrico",
  rubros: ["Moda e indumentaria", "Diseño y decoración", "Arte y cultura"],
  params: { contraste: { max: 0.6, defecto: 0.25 }, angulo: { min: 0, max: 0, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const t = 70 * p.escala;
    const forma = `<path d="M${n(t / 2)} 0L${n(t)} ${n(t * 0.7)}L${n(t / 2)} ${n(t * 1.4)}L0 ${n(t * 0.7)}Z" fill="${cerca(c.base, 0.03 + 0.1 * p.contraste)}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`;
    return `<defs>${patron(id("p"), t, forma, 0, t * 1.4)}</defs>` + rect(w, h, c.base) + capa("tejido", rectGrande(w, h, `url(#${id("p")})`));
  },
  movimiento: () => ({ duracion: 7, capas: [{ capa: "tejido", dx: 14, dy: 22, ciclosY: 1 }] }),
});
