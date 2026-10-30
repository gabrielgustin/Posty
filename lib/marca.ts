import { familiaDePropia, propiaDe } from "@/lib/fuentes-propias";
import type { Estudio } from "@/lib/tipos";

export const TIPOGRAFIAS: Record<string, { nombre: string; estilo: string; familia: string }> = {
  montserrat: { nombre: "Montserrat", estilo: "Moderna", familia: '"Montserrat Variable", system-ui, sans-serif' },
  poppins: { nombre: "Poppins", estilo: "Geométrica", familia: '"Poppins", system-ui, sans-serif' },
  inter: { nombre: "Inter", estilo: "Neutra", familia: '"Inter Variable", system-ui, sans-serif' },
  dmsans: { nombre: "DM Sans", estilo: "Amigable", familia: '"DM Sans Variable", system-ui, sans-serif' },
  raleway: { nombre: "Raleway", estilo: "Elegante", familia: '"Raleway Variable", system-ui, sans-serif' },
  nunito: { nombre: "Nunito", estilo: "Redondeada", familia: '"Nunito Variable", system-ui, sans-serif' },
  oswald: { nombre: "Oswald", estilo: "Con impacto", familia: '"Oswald Variable", system-ui, sans-serif' },
  geist: { nombre: "Geist", estilo: "Técnica", familia: '"Geist Variable", system-ui, sans-serif' },
  lora: { nombre: "Lora", estilo: "Clásica", familia: '"Lora Variable", Georgia, serif' },
  playfair: { nombre: "Playfair", estilo: "Editorial", familia: '"Playfair Display Variable", Georgia, serif' },
  sourceserif: { nombre: "Source Serif", estilo: "De lectura", familia: '"Source Serif 4 Variable", Georgia, serif' },
  bitter: { nombre: "Bitter", estilo: "Con carácter", familia: '"Bitter Variable", Georgia, serif' },
};

const familia = (clave: string) => (TIPOGRAFIAS[clave] ?? TIPOGRAFIAS.montserrat).familia;
const familiaDe = (estudio: Estudio, clave: string) => {
  const propia = propiaDe(estudio, clave);
  return propia ? `"${familiaDePropia(propia.id)}", system-ui, sans-serif` : familia(clave);
};

// Tipografía de los títulos y de los textos de las piezas de una marca.
export function fuentes(estudio: Estudio) {
  return { titulo: familiaDe(estudio, estudio.tipografia), texto: familiaDe(estudio, estudio.tipografiaTexto) };
}

function luminancia(hex: string) {
  const limpio = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const canal = parseInt(limpio.slice(i, i + 2), 16) / 255;
    return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function esOscuro(hex: string) {
  return luminancia(hex) < 0.4;
}

export type Variante = "primario" | "secundario" | "fondo";

export interface Paleta {
  fondo: string;
  texto: string;
  suave: string;
  acento: string;
}

// Combinación de colores de una pieza, a partir de uno de los fondos de la marca.
export function paleta(estudio: Estudio, variante: Variante): Paleta {
  const { primario, acento } = estudio.colores;
  const base = estudio.colores[variante];
  const oscuro = esOscuro(base);
  // Sobre algunos fondos el acento pierde contraste (por ejemplo coral sobre amarillo): se usa el texto.
  const [clara, oscura] = [luminancia(base), luminancia(acento)].sort((a, b) => b - a);
  const pocoLegible = (clara + 0.05) / (oscura + 0.05) < 2;
  const contraste = Math.abs(luminancia(base) - luminancia(acento));
  return {
    fondo: base,
    texto: oscuro ? "#FFFFFF" : esOscuro(primario) ? primario : "#16181C",
    suave: oscuro ? "rgba(255,255,255,0.76)" : "rgba(20,24,28,0.66)",
    acento: contraste < 0.12 || pocoLegible ? (oscuro ? "#FFFFFF" : primario) : acento,
  };
}

const VARIANTES: Variante[] = ["primario", "fondo", "secundario"];

// Cada pieza usa uno de los tres fondos de la marca para que el feed no quede uniforme.
export function variantePorId(id: string): Variante {
  let suma = 0;
  for (const letra of id) suma += letra.charCodeAt(0);
  return VARIANTES[suma % VARIANTES.length];
}
