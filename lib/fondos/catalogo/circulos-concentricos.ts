import { cerca, definirFondo, n, rect } from "../svg";

// Círculos concéntricos desde el centro de un borde.
export default definirFondo({
  id: "circulos-concentricos",
  nombre: "Círculos concéntricos",
  categoria: "geometrico",
  params: { contraste: { max: 0.7, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const a = (p.angulo * Math.PI) / 180;
    const [cx, cy] = [w / 2 + Math.cos(a) * w * 0.55, h / 2 + Math.sin(a) * h * 0.55];
    const color = cerca(c.base, 0.08 + 0.2 * p.contraste);
    let formas = rect(w, h, c.base);
    for (let r = 40 * p.escala; r < Math.hypot(w, h) * 1.1; r += 46 * p.escala) {
      formas += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${color}" stroke-width="${(1.5 + 2 * p.intensidad).toFixed(1)}"/>`;
    }
    return formas;
  },
});
