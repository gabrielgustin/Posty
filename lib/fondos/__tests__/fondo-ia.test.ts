import { describe, expect, it } from "vitest";
import { MINIMO } from "@/lib/diseno/contraste";
import { validarDiseno } from "@/lib/diseno/esquema";
import { peorContraste, rangoDeLuz, zonaDeTexto } from "../contraste";
import { disenoConFondoIA, OSCURECER_SIN_MEDIR, type Pixeles } from "../diseno";
import { MARCAS } from "./paletas";
import type { Contenido, Pieza } from "@/lib/tipos";

const estudio = MARCAS[0];
const contenido: Contenido = { titulo: "Despidos", bajada: "Tres pasos", puntos: [], cierre: "Escribinos", texto: "x", hashtags: [] };
const pieza: Pick<Pieza, "id" | "formato" | "contenido"> = { id: "p-ia", formato: "post", contenido };
const fondo = { tipo: "ia" as const, src: "https://x/f.png", prompt: "p", semilla: 3, fecha: "2026-10-16T00:00:00Z", modelo: "z-image-turbo" };

const liso = (gris: number): Pixeles => {
  const [ancho, alto] = [40, 40];
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  for (let i = 0; i < datos.length; i += 4) datos.set([gris, gris, gris, 255], i);
  return { datos, ancho, alto };
};

describe("disenoConFondoIA", () => {
  it("guarda el fondo de IA y da un diseño válido", () => {
    const d = disenoConFondoIA(pieza, estudio, fondo, liso(40), "oscuro");
    expect(d.fondo).toEqual(fondo);
    expect(validarDiseno(d).ok).toBe(true);
  });

  it("sobre una imagen muy clara, el texto se lee (otro color o capa oscura)", () => {
    const px = liso(245);
    const d = disenoConFondoIA(pieza, estudio, fondo, px, "claro");
    const rango = rangoDeLuz(px.datos, px.ancho, px.alto, zonaDeTexto("post"));
    expect(d.oscurecer > 0 || d.colores.texto !== undefined).toBe(true);
    if (d.oscurecer === 0 && d.colores.texto) expect(peorContraste(d.colores.texto, rango)).toBeGreaterThanOrEqual(MINIMO.normal);
  });

  it("sobre una imagen oscura no suma capa", () => {
    expect(disenoConFondoIA(pieza, estudio, fondo, liso(15), "oscuro").oscurecer).toBe(0);
  });

  it("si no se pudo medir, usa el tono del servidor", () => {
    expect(disenoConFondoIA(pieza, estudio, fondo, null, "claro").oscurecer).toBe(OSCURECER_SIN_MEDIR);
    expect(disenoConFondoIA(pieza, estudio, fondo, null, "mixto").oscurecer).toBe(OSCURECER_SIN_MEDIR);
    expect(disenoConFondoIA(pieza, estudio, fondo, null, "oscuro").oscurecer).toBe(0);
  });
});
