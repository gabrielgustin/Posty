import { BLANCO, MINIMO, razonContraste, TINTA } from "@/lib/diseno/contraste";

// Sin mayúsculas ni tildes, letra por letra: el largo no cambia y los índices valen también en el título original.
const plano = (s: string) =>
  s
    .split("")
    .map((c) => c.normalize("NFD")[0].toLowerCase())
    .join("");

// Parte el título en [antes, palabra resaltada, después], o null si la palabra no está (p. ej. editaron el título).
export function partirTitulo(titulo: string, resaltado?: string): [string, string, string] | null {
  const buscado = plano((resaltado ?? "").trim());
  const t = plano(titulo);
  if (!buscado || t.length !== titulo.length) return null;
  const i = t.indexOf(buscado);
  return i < 0 ? null : [titulo.slice(0, i), titulo.slice(i, i + buscado.length), titulo.slice(i + buscado.length)];
}

// Estilo del marcador con el acento de la marca. Si el texto se lee sobre el acento, es una barra detrás de la mitad
// de abajo de la palabra; si no, un recuadro entero con texto Tinta o blanco (el que más contraste dé). Si el acento casi
// no se distingue del fondo, no hay marcador (null). Solo degradados y colores planos: se exporta igual a PNG.
export function estiloMarcador(c: { texto: string; fondo: string; acento: string }): React.CSSProperties | null {
  if (razonContraste(c.acento, c.fondo) < 1.2) return null;
  if (razonContraste(c.texto, c.acento) >= MINIMO.grande)
    return {
      backgroundImage: `linear-gradient(${c.acento}, ${c.acento})`,
      backgroundRepeat: "no-repeat",
      backgroundSize: "100% 46%",
      backgroundPosition: "0 88%",
      padding: "0 0.1em",
      margin: "0 -0.1em",
    };
  const sobre = razonContraste(TINTA, c.acento) >= razonContraste(BLANCO, c.acento) ? TINTA : BLANCO;
  return { background: c.acento, color: sobre, borderRadius: "0.12em", padding: "0 0.14em", margin: "0 -0.04em" };
}

// Texto con un renglón por viñeta.
export const lineasDe = (texto: string) =>
  texto
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
