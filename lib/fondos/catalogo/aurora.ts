import { azar, definirFondo, hash, n, radial, rect } from "../svg";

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
      formas += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radio)}" fill="url(#${id(`m${i}`)})"/>`;
    });
    return `<defs>${defs}</defs>${formas}`;
  },
});
