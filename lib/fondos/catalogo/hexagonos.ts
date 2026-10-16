import { capa, cerca, definirFondo, n, patron, rect, rectGrande } from "../svg";

// Panal de hexágonos de línea fina.
export default definirFondo({
  id: "hexagonos",
  nombre: "Hexágonos",
  categoria: "geometrico",
  rubros: ["Tecnología y software", "Industria y producción", "Salud y bienestar"],
  params: { contraste: { max: 0.6, defecto: 0.3 }, angulo: { min: 0, max: 0, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const r = 40 * p.escala;
    const [ancho, alto] = [r * 3, r * Math.sqrt(3)];
    const hex = (x: number, y: number) =>
      "M" + Array.from({ length: 6 }, (_, i) => `${n(x + r * Math.cos((i * Math.PI) / 3))} ${n(y + r * Math.sin((i * Math.PI) / 3))}`).join("L") + "Z";
    const forma = `<path d="${hex(r, alto / 2)}${hex(r * 2.5, 0)}${hex(r * 2.5, alto)}" fill="none" stroke="${cerca(c.base, 0.1 + 0.2 * p.contraste)}" stroke-width="${(1.2 + 1.5 * p.intensidad).toFixed(1)}"/>`;
    return `<defs>${patron(id("p"), ancho, forma, 0, alto)}</defs>` + rect(w, h, c.base) + capa("tejido", rectGrande(w, h, `url(#${id("p")})`));
  },
  movimiento: () => ({ duracion: 7, capas: [{ capa: "tejido", dx: 20, dy: 14, giro: 0.8 }] }),
});
