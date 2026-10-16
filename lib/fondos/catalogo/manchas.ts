import { azar, cerca, definirFondo, hash, mancha, mezclar, rect } from "../svg";

// Manchas orgánicas grandes que asoman por los bordes.
export default definirFondo({
  id: "manchas",
  nombre: "Manchas",
  categoria: "organico",
  rubros: ["Salud y bienestar", "Psicología y terapias", "Veterinaria y mascotas", "ONG y fundaciones"],
  params: { contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("manchas") + Math.round(p.angulo));
    const lugares = [
      [w * 1.0, h * 0.05],
      [-w * 0.05, h * 0.55],
      [w * 0.95, h * 1.0],
    ];
    const colores = [mezclar(c.base, c.secundario, 0.3 + 0.4 * p.contraste), cerca(c.base, 0.06 + 0.14 * p.contraste), mezclar(c.base, c.acento, 0.2 + 0.3 * p.contraste)];
    return (
      rect(w, h, c.base) +
      lugares
        .map(([x, y], i) => `<path d="${mancha(x, y, w * (0.3 + r() * 0.12) * p.escala, r)}" fill="${colores[i]}" fill-opacity="${(0.5 + 0.5 * p.intensidad).toFixed(2)}"/>`)
        .join("")
    );
  },
});
