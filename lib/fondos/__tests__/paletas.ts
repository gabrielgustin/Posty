import { Resvg } from "@resvg/resvg-js";
import estudiosSemilla from "@/data/estudios.json";
import type { Estudio } from "@/lib/tipos";
import type { Pixeles } from "../diseno";

const cambel = (estudiosSemilla as unknown as Estudio[])[0];

// Tres marcas bien distintas: una oscura y sobria (la de ejemplo), una clara y cálida y una saturada.
export const MARCAS: Estudio[] = [
  cambel,
  { ...cambel, id: "panaderia", rubro: "Gastronomía", tipografia: "nunito", colores: { primario: "#F6E7C8", secundario: "#E9B872", acento: "#C2410C", fondo: "#FFF8EC" } },
  { ...cambel, id: "gimnasio", rubro: "Fitness y deporte", tipografia: "oswald", colores: { primario: "#7C3AED", secundario: "#22D3EE", acento: "#FACC15", fondo: "#F4F4F5" } },
];

// Rasteriza un SVG al ancho pedido, como hace el canvas en el navegador.
export function rasterizar(svg: string, ancho: number): Pixeles {
  const imagen = new Resvg(svg, { fitTo: { mode: "width", value: ancho }, font: { loadSystemFonts: false } }).render();
  return { datos: imagen.pixels, ancho: imagen.width, alto: imagen.height };
}
