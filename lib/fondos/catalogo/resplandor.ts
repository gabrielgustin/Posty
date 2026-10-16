import { capa, definirFondo, mezclar, radial, rect, rectGrande } from "../svg";

// Un resplandor del acento desde abajo, como una luz de escenario.
export default definirFondo({
  id: "resplandor",
  nombre: "Resplandor",
  categoria: "vibrante",
  rubros: ["Eventos y celebraciones", "Gastronomía", "Fitness y deporte"],
  params: { contraste: { max: 0.7, defecto: 0.4 } },
  dibujar: ({ c, p, w, h, id }) => {
    const luz = mezclar(c.base, c.acento, 0.25 + 0.5 * p.contraste);
    return (
      `<defs>${radial(id("r"), [[0, luz], [0.55, mezclar(c.base, luz, 0.35)], [1, c.base]], w * (0.5 + Math.cos((p.angulo * Math.PI) / 180) * 0.3), h * 1.05, h * 0.75 * p.escala)}</defs>` +
      rect(w, h, c.base) +
      capa("luz", rectGrande(w, h, `url(#${id("r")})`))
    );
  },
  movimiento: ({ p, w, h }) => ({
    duracion: 6,
    capas: [{ capa: "luz", dx: 36, dy: -30, ciclosY: 1, escala: 0.08, opacidad: 0.2, pivote: [w * (0.5 + Math.cos((p.angulo * Math.PI) / 180) * 0.3), h * 1.05] }],
  }),
});
