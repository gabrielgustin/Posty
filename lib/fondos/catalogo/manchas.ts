import { azar, capa, cerca, definirFondo, hash, mancha, mezclar, rect } from "../svg";

// Manchas orgánicas grandes que asoman por los bordes.
const lugaresDe = (w: number, h: number) => [
  [w * 1.0, h * 0.05],
  [-w * 0.05, h * 0.55],
  [w * 0.95, h * 1.0],
];

export default definirFondo({
  id: "manchas",
  nombre: "Manchas",
  categoria: "organico",
  rubros: ["Salud y bienestar", "Psicología y terapias", "Veterinaria y mascotas", "ONG y fundaciones"],
  params: { contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("manchas") + Math.round(p.angulo));
    const lugares = lugaresDe(w, h);
    const colores = [mezclar(c.base, c.secundario, 0.3 + 0.4 * p.contraste), cerca(c.base, 0.06 + 0.14 * p.contraste), mezclar(c.base, c.acento, 0.2 + 0.3 * p.contraste)];
    return (
      rect(w, h, c.base) +
      lugares
        .map(([x, y], i) => capa(`m${i}`, `<path d="${mancha(x, y, w * (0.3 + r() * 0.12) * p.escala, r)}" fill="${colores[i]}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`))
        .join("")
    );
  },
  movimiento: ({ w, h }) => {
    const [a, b, c] = lugaresDe(w, h);
    return {
      duracion: 8,
      capas: [
        { capa: "m0", dx: -14, dy: 18, escala: 0.03, pivote: [a[0], a[1]] },
        { capa: "m1", dx: 16, dy: -12, escala: 0.03, pivote: [b[0], b[1]] },
        { capa: "m2", dx: -15, dy: -16, escala: 0.03, pivote: [c[0], c[1]] },
      ],
    };
  },
});
