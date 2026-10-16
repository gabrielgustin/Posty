import { cerca, definirFondo, n, patron, rect } from "../svg";

// Trama cruzada densa, como una tela de lino.
export default definirFondo({
  id: "lino",
  nombre: "Lino",
  categoria: "textura",
  rubros: ["Moda e indumentaria", "Diseño y decoración", "Hogar y servicios técnicos"],
  params: { contraste: { max: 0.6, defecto: 0.25 }, angulo: { min: 0, max: 45, defecto: 0 } },
  dibujar: ({ c, p, w, h, id }) => {
    const t = 8 * p.escala;
    const color = cerca(c.base, 0.06 + 0.18 * p.contraste);
    const tejido = `<path d="M0 ${n(t / 2)}H${n(t)}M${n(t / 2)} 0V${n(t)}" stroke="${color}" stroke-width="1" stroke-opacity="${(0.35 + 0.5 * p.intensidad).toFixed(2)}"/>`;
    return `<defs>${patron(id("p"), t, tejido, p.angulo)}</defs>` + rect(w, h, c.base) + rect(w, h, `url(#${id("p")})`);
  },
});
