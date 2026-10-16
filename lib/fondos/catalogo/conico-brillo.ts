import { capa, conico, definirFondo, mezclar, rect } from "../svg";

// Degradado cónico que gira alrededor de una esquina, entre el color base y el secundario.
export default definirFondo({
  id: "conico-brillo",
  nombre: "Cónico",
  categoria: "vibrante",
  rubros: ["Tecnología y software", "Fitness y deporte", "Marketing y comunicación"],
  params: { contraste: { max: 0.8, defecto: 0.45 } },
  dibujar: ({ c, p, w, h }) => {
    const otro = mezclar(c.base, c.secundario, 0.25 + 0.6 * p.contraste);
    const brillo = mezclar(c.base, c.acento, 0.15 + 0.35 * p.contraste);
    // El color base debajo tapa las uniones entre cuñas.
    return rect(w, h, c.base) + capa("cunas", conico(w * 1.05, -h * 0.05, Math.hypot(w, h) * 1.2, [c.base, otro, brillo, c.base], p.angulo));
  },
  movimiento: ({ w, h }) => ({ duracion: 8, capas: [{ capa: "cunas", giro: 4, pivote: [w * 1.05, -h * 0.05] }] }),
});
