import { capa, cerca, definirFondo, onda, rect } from "../svg";

// Líneas onduladas finas, como el agua.
// Las líneas se pasan del lienzo para que, al moverse, no se vean sus puntas.
const MARGEN = 80;

export default definirFondo({
  id: "ondas-suaves",
  nombre: "Ondas suaves",
  categoria: "organico",
  rubros: ["Salud y bienestar", "Turismo y hotelería", "Psicología y terapias"],
  params: { contraste: { max: 0.7, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const color = cerca(c.base, 0.1 + 0.25 * p.contraste);
    const separacion = 70 * p.escala;
    let lineas = "";
    for (let y = separacion / 2, i = 0; y < h + 40; y += separacion, i++) {
      lineas += `<path d="${onda(w + 2 * MARGEN, h, y, 14 * p.escala, w * 0.8, p.angulo / 40 + i * 0.5)}" fill="none" stroke="${color}" stroke-width="${(1.2 + p.intensidad * 1.8).toFixed(1)}"/>`;
    }
    return rect(w, h, c.base) + capa("lineas", `<g transform="translate(${-MARGEN} 0)">${lineas}</g>`);
  },
  movimiento: () => ({ duracion: 7, capas: [{ capa: "lineas", dx: 28, dy: 10, ciclosY: 1 }] }),
});
