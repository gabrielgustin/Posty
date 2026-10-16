import { capa, definirFondo, n, rect } from "../svg";

// Arcos concéntricos finos del acento desde una esquina.
export default definirFondo({
  id: "arcos-dorados",
  nombre: "Arcos",
  categoria: "elegante",
  rubros: ["Estudio jurídico", "Belleza y estética", "Inmobiliaria", "Turismo y hotelería"],
  params: { contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h }) => {
    const [cx, cy] = p.angulo < 180 ? [w * 1.05, h * 0.02] : [-w * 0.05, h * 0.98];
    let arcos = "";
    for (let i = 1; i <= 7; i++) {
      arcos += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(i * 70 * p.escala)}" fill="none" stroke="${c.acento}" stroke-width="${n(1.5 + p.intensidad * 1.5)}" stroke-opacity="${(0.15 + 0.5 * p.contraste * (1 - i / 9)).toFixed(2)}"/>`;
    }
    return rect(w, h, c.base) + capa("arcos", arcos);
  },
  movimiento: ({ p, w, h }) => ({
    duracion: 7,
    capas: [{ capa: "arcos", escala: 0.05, opacidad: 0.25, pivote: p.angulo < 180 ? [w * 1.05, h * 0.02] : [-w * 0.05, h * 0.98] }],
  }),
});
