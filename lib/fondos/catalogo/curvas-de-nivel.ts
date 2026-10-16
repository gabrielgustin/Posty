import { azar, cerca, definirFondo, hash, mancha, rect } from "../svg";

// Anillos irregulares como un mapa topográfico.
export default definirFondo({
  id: "curvas-de-nivel",
  nombre: "Curvas de nivel",
  categoria: "organico",
  rubros: ["Agro y campo", "Turismo y hotelería", "Logística y transporte", "Arquitectura y construcción"],
  params: { contraste: { max: 0.7, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const color = cerca(c.base, 0.1 + 0.25 * p.contraste);
    const centros = [
      [w * 0.85, h * 0.15],
      [w * 0.1, h * 0.9],
    ];
    let anillos = rect(w, h, c.base);
    centros.forEach(([x, y], k) => {
      for (let i = 1; i <= 9; i++) {
        const r = azar(hash("nivel") + k * 100 + Math.round(p.angulo));
        anillos += `<path d="${mancha(x, y, i * 55 * p.escala, r, 9, 0.18)}" fill="none" stroke="${color}" stroke-width="${(1 + p.intensidad * 1.5).toFixed(1)}"/>`;
      }
    });
    return anillos;
  },
});
