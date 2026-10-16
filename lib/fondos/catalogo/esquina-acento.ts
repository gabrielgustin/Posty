import { definirFondo, n, rect } from "../svg";

// Un cuarto de círculo del acento asomando por una esquina.
export default definirFondo({
  id: "esquina-acento",
  nombre: "Esquina de acento",
  categoria: "minimalista",
  params: { angulo: { min: 0, max: 270, defecto: 0 } },
  dibujar: ({ c, p, w, h }) => {
    // El ángulo elige la esquina: 0 arriba a la derecha, 90 abajo a la derecha, 180 abajo a la izquierda, 270 arriba a la izquierda.
    const esquina = Math.round(p.angulo / 90) % 4;
    const [x, y] = [
      [w, 0],
      [w, h],
      [0, h],
      [0, 0],
    ][esquina];
    return (
      rect(w, h, c.base) +
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(170 * p.escala)}" fill="${c.acento}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`
    );
  },
});
