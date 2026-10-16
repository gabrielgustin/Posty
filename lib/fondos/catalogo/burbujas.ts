import { azar, capa, cerca, definirFondo, hash, n, rect } from "../svg";

// Círculos de distintos tamaños, transparentes, flotando.
export default definirFondo({
  id: "burbujas",
  nombre: "Burbujas",
  categoria: "organico",
  rubros: ["Veterinaria y mascotas", "Educación", "Hogar y servicios técnicos", "Odontología"],
  params: { contraste: { max: 0.7, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("burbujas") + Math.round(p.angulo));
    const grupos = ["", ""];
    for (let i = 0; i < 16; i++) {
      const radio = (20 + r() ** 2 * 160) * p.escala;
      grupos[i % 2] += `<circle cx="${n(r() * w)}" cy="${n(r() * h)}" r="${n(radio)}" fill="${i % 4 === 0 ? c.acento : cerca(c.base, 0.2 + 0.2 * p.contraste)}" fill-opacity="${(0.06 + 0.16 * p.intensidad * p.contraste * 2).toFixed(2)}"/>`;
    }
    return rect(w, h, c.base) + capa("b0", grupos[0]) + capa("b1", grupos[1]);
  },
  movimiento: () => ({
    duracion: 7,
    capas: [
      { capa: "b0", dx: 12, dy: -32, ciclosY: 1, opacidad: 0.2 },
      { capa: "b1", dx: -12, dy: 32, ciclosY: 1 },
    ],
  }),
});
