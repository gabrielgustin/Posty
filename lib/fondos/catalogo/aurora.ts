import { azar, capa, definirFondo, hash, n, radial, rect } from "../svg";

// Malla de color: manchas grandes y difusas de los colores de la marca que se funden entre sí.
export default definirFondo({
  id: "aurora",
  nombre: "Aurora",
  categoria: "vibrante",
  rubros: ["Belleza y estética", "Moda e indumentaria", "Eventos y celebraciones", "Marketing y comunicación"],
  params: { contraste: { max: 0.8, defecto: 0.5 } },
  dibujar: ({ c, p, w, h, id }) => {
    const r = azar(hash("aurora") + Math.round(p.angulo));
    const colores = [c.secundario, c.acento, c.primario, c.fondo];
    let defs = "";
    let formas = rect(w, h, c.base);
    colores.forEach((color, i) => {
      const [cx, cy] = [w * (0.1 + r() * 0.8), h * (i % 2 ? 0.75 + r() * 0.3 : r() * 0.3)];
      const radio = w * (0.45 + r() * 0.3) * p.escala;
      defs += radial(id(`m${i}`), [[0, color, 0.25 + 0.45 * p.contraste], [1, color, 0]], cx, cy, radio);
      formas += capa(`m${i}`, `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radio)}" fill="url(#${id(`m${i}`)})"/>`);
    });
    return `<defs>${defs}</defs>${formas}`;
  },
  movimiento: () => ({
    duracion: 8,
    capas: [
      { capa: "m0", dx: 40, dy: 30, escala: 0.06, opacidad: 0.15 },
      { capa: "m1", dx: -34, dy: 36, escala: 0.05, opacidad: 0.12 },
      { capa: "m2", dx: 30, dy: -34, ciclosY: 1, escala: 0.06, opacidad: 0.15 },
      { capa: "m3", dx: -26, dy: -28, ciclosY: 1, escala: 0.05, opacidad: 0.12 },
    ],
  }),
});
