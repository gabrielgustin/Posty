import { capa, cerca, definirFondo, n, patron, rect, rectGrande } from "../svg";

// Grilla de triángulos alternados en dos tonos muy cercanos.
export default definirFondo({
  id: "triangulos",
  nombre: "Triángulos",
  categoria: "geometrico",
  rubros: ["Tecnología y software", "Industria y producción", "Arquitectura y construcción"],
  params: { contraste: { max: 0.6, defecto: 0.25 }, angulo: { min: 0, max: 0, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const t = 90 * p.escala;
    const alto = t * 0.866;
    const tono = cerca(c.base, 0.03 + 0.12 * p.contraste);
    const forma = `<path d="M0 ${n(alto)}L${n(t / 2)} 0L${n(t)} ${n(alto)}Z" fill="${tono}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`;
    return `<defs>${patron(id("p"), t, forma, 0, alto)}</defs>` + rect(w, h, c.base) + capa("tejido", rectGrande(w, h, `url(#${id("p")})`));
  },
  movimiento: () => ({ duracion: 8, capas: [{ capa: "tejido", dx: 24, dy: 12 }] }),
});
