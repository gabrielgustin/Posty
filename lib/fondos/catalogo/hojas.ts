import { azar, definirFondo, hash, mezclar, n, rect } from "../svg";

// Hojas alargadas que entran por los bordes.
export default definirFondo({
  id: "hojas",
  nombre: "Hojas",
  categoria: "organico",
  rubros: ["Agro y campo", "Gastronomía", "Salud y bienestar", "Diseño y decoración"],
  params: { contraste: { max: 0.7, defecto: 0.35 } },
  dibujar: ({ c, p, w, h }) => {
    const r = azar(hash("hojas") + Math.round(p.angulo));
    const color = mezclar(c.base, c.secundario, 0.3 + 0.4 * p.contraste);
    let formas = rect(w, h, c.base);
    for (let i = 0; i < 10; i++) {
      const izquierda = i % 2 === 0;
      const [x, y] = [izquierda ? r() * w * 0.12 : w - r() * w * 0.12, (i / 10) * h + r() * 80];
      const largo = (110 + r() * 90) * p.escala;
      const giro = (izquierda ? -40 : 220) + r() * 80;
      formas += `<path d="M0 0Q${n(largo / 2)} ${n(-largo / 4)} ${n(largo)} 0Q${n(largo / 2)} ${n(largo / 4)} 0 0Z" transform="translate(${n(x)} ${n(y)}) rotate(${n(giro)})" fill="${color}" fill-opacity="${(0.35 + 0.5 * p.intensidad).toFixed(2)}"/>`;
    }
    return formas;
  },
});
