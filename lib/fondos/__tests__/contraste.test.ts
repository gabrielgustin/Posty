import { describe, expect, it } from "vitest";
import { validarDiseno } from "@/lib/diseno/esquema";
import { MINIMO } from "@/lib/diseno/contraste";
import { paleta, type Variante } from "@/lib/marca";
import type { Estudio, Formato } from "@/lib/tipos";
import { gris, peorContraste, rangoDeLuz, zonaDeTexto } from "../contraste";
import { disenoConFondo, FACTOR_MEDICION } from "../diseno";
import { FONDOS, lienzoDe, paramsPorDefecto, svgDeFondo } from "../registro";
import { MARCAS, rasterizar } from "./paletas";

const contenido = { titulo: "Título", bajada: "Bajada", puntos: [], cierre: "Cierre", texto: "", hashtags: [] };

// Mide de nuevo el fondo ya terminado (con la capa oscura encima, si la lleva) y devuelve el rango de luz.
function medirTerminado(svg: string, oscurecer: number, formato: Formato) {
  const conCapa = oscurecer > 0 ? svg.replace("</svg>", `<rect width="100%" height="100%" fill="#000" fill-opacity="${oscurecer}"/></svg>`) : svg;
  const px = rasterizar(conCapa, Math.round(1080 * FACTOR_MEDICION));
  return rangoDeLuz(px.datos, px.ancho, px.alto, zonaDeTexto(formato));
}

describe("rango de luz", () => {
  it("lee bien un fondo liso", () => {
    const px = rasterizar(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#767676"/></svg>`, 100);
    const r = rangoDeLuz(px.datos, px.ancho, px.alto, { x: 0, y: 0, ancho: 1, alto: 1 });
    expect(r.min).toBeCloseTo(0.181, 2);
    expect(r.max).toBeCloseTo(0.181, 2);
    expect(peorContraste("#FFFFFF", r)).toBeCloseTo(4.54, 1);
  });

  it("gris devuelve la luminancia pedida", () => {
    expect(gris(0)).toBe("#000000");
    expect(gris(1)).toBe("#FFFFFF");
  });
});

describe("contraste medido sobre los fondos de código", () => {
  const casos: [Formato, Variante][] = [
    ["post", "primario"],
    ["post", "fondo"],
    ["historia", "secundario"],
  ];

  it("todos los fondos con tres paletas dejan el texto legible (4.5) y el acento a 3", () => {
    let conCapa = 0;
    let total = 0;
    for (const def of FONDOS)
      for (const marca of MARCAS as Estudio[])
        for (const [formato, variante] of casos) {
          const fondo = { tipo: "codigo" as const, id: def.id, variante, params: paramsPorDefecto(def) };
          const lienzo = lienzoDe(formato);
          const svg = svgDeFondo(fondo, marca, lienzo, "t")!;
          const px = rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION));
          const d = disenoConFondo({ id: "x", formato, contenido }, marca, fondo, px);
          expect(validarDiseno(d).ok).toBe(true);

          const rango = medirTerminado(svg, d.oscurecer, formato);
          const etiqueta = `${def.id} ${marca.id} ${formato} ${variante}`;
          // Los colores finales: los que pisa el diseño o, si no los pisa, los de la paleta.
          const p = paleta(marca, variante);
          expect(peorContraste(d.colores.texto ?? p.texto, rango), etiqueta).toBeGreaterThanOrEqual(MINIMO.normal - 0.05);
          expect(peorContraste(d.colores.acento ?? p.acento, rango), etiqueta).toBeGreaterThanOrEqual(MINIMO.grande - 0.05);
          if (d.oscurecer > 0) conCapa++;
          total++;
        }
    // La capa es el último recurso: la mayoría se arregla sin oscurecer.
    expect(conCapa / total).toBeLessThan(0.35);
  });
});
