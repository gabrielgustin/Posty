import { cerca, definirFondo, radial, rect } from "../svg";

// Un resplandor suave que entra desde afuera del lienzo.
export default definirFondo({
  id: "punto-focal",
  nombre: "Punto focal",
  categoria: "minimalista",
  params: { angulo: { defecto: 315 } },
  dibujar: ({ c, p, w, h, id }) => {
    const a = (p.angulo * Math.PI) / 180;
    const [cx, cy] = [w / 2 + Math.cos(a) * w * 0.6, h / 2 + Math.sin(a) * h * 0.6];
    const luz = cerca(c.base, 0.08 + 0.18 * p.contraste);
    return (
      `<defs>${radial(id("r"), [[0, luz], [1, c.base]], cx, cy, w * 0.9 * p.escala)}</defs>` + rect(w, h, `url(#${id("r")})`)
    );
  },
});
