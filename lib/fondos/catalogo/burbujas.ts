import { azar, cerca, definirFondo, hash, n, rect } from "../svg";

// Círculos de distintos tamaños, transparentes, flotando.
export default definirFondo({
  id: "burbujas",
  nombre: "Burbujas",
  categoria: "organico",
  rubros: ["Veterinaria y mascotas", "Educación", "Hogar y servicios técnicos", "Odontología"],
  params: { contraste: { max: 0.7, defecto: 0.3 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("burbujas") + Math.round(p.angulo));
    let formas = rect(w, h, c.base);
    for (let i = 0; i < 16; i++) {
      const radio = (20 + r() ** 2 * 160) * p.escala;
      formas += `<circle cx="${n(r() * w)}" cy="${n(r() * h)}" r="${n(radio)}" fill="${i % 4 === 0 ? c.acento : cerca(c.base, 0.2 + 0.2 * p.contraste)}" fill-opacity="${(0.06 + 0.16 * p.intensidad * p.contraste * 2).toFixed(2)}"/>`;
    }
    return formas;
  },
});
