import type { Estudio, Tipografia } from "@/lib/tipos";

export const TIPOGRAFIAS: Record<Tipografia, { nombre: string; familia: string }> = {
  montserrat: { nombre: "Moderna", familia: "var(--font-montserrat), system-ui, sans-serif" },
  lora: { nombre: "Clásica", familia: "var(--font-lora), Georgia, serif" },
  neutra: { nombre: "Neutra", familia: "var(--font-geist-sans), system-ui, sans-serif" },
};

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

export interface Paleta {
  fondo: string;
  texto: string;
  suave: string;
  acento: string;
  logo: "claro" | "oscuro";
}

// Cada pieza usa una de dos paletas del estudio para que el feed no quede uniforme.
export function paleta(estudio: Estudio, variante: "primario" | "fondo"): Paleta {
  const { primario, acento, fondo } = estudio.colores;
  const base = variante === "primario" ? primario : fondo;
  const oscuro = esOscuro(base);
  const texto = oscuro ? "#FFFFFF" : esOscuro(primario) ? primario : "#16181C";
  return {
    fondo: base,
    texto,
    suave: oscuro ? "rgba(255,255,255,0.72)" : "rgba(20,24,28,0.66)",
    acento,
    logo: oscuro ? "claro" : "oscuro",
  };
}

export function variantePorId(id: string): "primario" | "fondo" {
  let suma = 0;
  for (const letra of id) suma += letra.charCodeAt(0);
  return suma % 2 === 0 ? "primario" : "fondo";
}
