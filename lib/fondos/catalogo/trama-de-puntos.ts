import { capa, cerca, definirFondo, n, rect } from "../svg";

// Trama de puntos que crecen hacia un borde, como una impresión de semitono.
export default definirFondo({
  id: "trama-de-puntos",
  nombre: "Trama de puntos",
  categoria: "textura",
  rubros: ["Marketing y comunicación", "Fotografía y video", "Arte y cultura"],
  params: { contraste: { max: 0.7, defecto: 0.35 }, angulo: { min: 0, max: 180, defecto: 90 } },
  dibujar: ({ c, p, w, h }) => {
    const paso = 34 * p.escala;
    const color = cerca(c.base, 0.1 + 0.25 * p.contraste);
    // Con ángulo 90 crecen hacia abajo; con 0 hacia la derecha; con 180 hacia la izquierda.
    const a = (p.angulo * Math.PI) / 180;
    let puntos = "";
    for (let y = paso / 2; y < h; y += paso)
      for (let x = paso / 2; x < w; x += paso) {
        const t = Math.max(0, ((x / w - 0.5) * Math.cos(a) + (y / h - 0.5) * Math.sin(a)) * 1.4 + 0.3);
        if (t > 0.05) puntos += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.min(1, t) * paso * 0.32 * (0.5 + p.intensidad / 2))}" fill="${color}"/>`;
      }
    return rect(w, h, c.base) + capa("puntos", puntos);
  },
  movimiento: () => ({ duracion: 8, capas: [{ capa: "puntos", dx: 10, dy: 14, escala: 0.03 }] }),
});
