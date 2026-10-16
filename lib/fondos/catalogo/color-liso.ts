import { definirFondo, rect } from "../svg";

// El color de la marca, sin nada más. No entra en la elección automática: solo lo usa quien elige
// "Color liso de tu marca" al armar el mes (el texto se ajusta al contraste como en cualquier otro fondo).
export default definirFondo({
  id: "color-liso",
  nombre: "Color liso",
  categoria: "minimalista",
  manual: true,
  dibujar: ({ c, w, h }) => rect(w, h, c.base),
});
