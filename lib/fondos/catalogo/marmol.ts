import { azar, capa, cerca, definirFondo, hash, n, rect } from "../svg";

// Vetas suaves como de mármol, cruzando en diagonal.
export default definirFondo({
  id: "marmol",
  nombre: "Mármol",
  categoria: "elegante",
  rubros: ["Arquitectura y construcción", "Diseño y decoración", "Odontología", "Belleza y estética"],
  params: { contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("marmol") + Math.round(p.angulo * 10));
    let vetas = "";
    for (let i = 0; i < 9; i++) {
      const y0 = h * (r() * 1.2 - 0.1);
      const caida = h * (0.25 + r() * 0.35);
      const d = `M${n(-50)} ${n(y0)}C${n(w * 0.3)} ${n(y0 + caida * (r() - 0.2))} ${n(w * 0.6)} ${n(y0 + caida * r())} ${n(w + 50)} ${n(y0 + caida)}`;
      vetas += `<path d="${d}" fill="none" stroke="${cerca(c.base, 0.12 + 0.25 * p.contraste)}" stroke-width="${n((0.8 + r() * 2.5) * p.escala)}" stroke-opacity="${(0.3 + 0.5 * p.intensidad * r()).toFixed(2)}"/>`;
    }
    return rect(w, h, c.base) + capa("vetas", vetas);
  },
  movimiento: () => ({ duracion: 8, capas: [{ capa: "vetas", dx: 18, dy: 12, giro: 0.6 }] }),
});
