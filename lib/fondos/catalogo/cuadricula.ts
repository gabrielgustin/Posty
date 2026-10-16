import { capa, cerca, definirFondo, n, patron, rect, rectGrande } from "../svg";

// Cuadrícula de línea fina, como papel milimetrado.
export default definirFondo({
  id: "cuadricula",
  nombre: "Cuadrícula",
  categoria: "geometrico",
  rubros: ["Estudio contable", "Arquitectura y construcción", "Educación", "Tecnología y software"],
  params: { contraste: { max: 0.6, defecto: 0.3 }, angulo: { min: 0, max: 45, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const t = 60 * p.escala;
    const color = cerca(c.base, 0.08 + 0.2 * p.contraste);
    const lineas = `<path d="M${n(t)} 0L0 0L0 ${n(t)}" fill="none" stroke="${color}" stroke-width="${(1 + 1.5 * p.intensidad).toFixed(1)}"/>`;
    return `<defs>${patron(id("p"), t, lineas, p.angulo)}</defs>` + rect(w, h, c.base) + capa("tejido", rectGrande(w, h, `url(#${id("p")})`));
  },
  movimiento: () => ({ duracion: 8, capas: [{ capa: "tejido", dx: 22, dy: 16, giro: 0.8 }] }),
});
