import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RANGOS } from "@/lib/diseno/esquema";
import { FONDOS, LIENZOS, paramsPorDefecto, svgDeFondo } from "../registro";
import { CATEGORIAS, type NombreParam } from "../tipos";
import { MARCAS, rasterizar } from "./paletas";

const NOMBRES: NombreParam[] = ["intensidad", "escala", "angulo", "contraste"];

describe("registro de fondos", () => {
  it("cada archivo del catálogo está registrado", () => {
    const archivos = readdirSync(join(__dirname, "../catalogo")).filter((f) => f !== "index.ts").map((f) => f.replace(/\.ts$/, ""));
    expect(FONDOS.map((f) => f.id).sort()).toEqual(archivos.sort());
  });

  it("tiene unos 35 fondos con ids únicos en las 6 categorías", () => {
    expect(FONDOS.length).toBeGreaterThanOrEqual(35);
    expect(new Set(FONDOS.map((f) => f.id)).size).toBe(FONDOS.length);
    for (const categoria of Object.keys(CATEGORIAS)) {
      expect(FONDOS.filter((f) => f.categoria === categoria).length, categoria).toBeGreaterThanOrEqual(5);
    }
  });

  it("los rangos de cada fondo caben en los del esquema", () => {
    for (const f of FONDOS)
      for (const k of NOMBRES) {
        const r = f.params[k];
        expect(r.min, `${f.id}.${k}`).toBeGreaterThanOrEqual(RANGOS[k].min);
        expect(r.max, `${f.id}.${k}`).toBeLessThanOrEqual(RANGOS[k].max);
        expect(r.defecto).toBeGreaterThanOrEqual(r.min);
        expect(r.defecto).toBeLessThanOrEqual(r.max);
      }
  });

  it("cada fondo genera un SVG válido con tres paletas, sin técnicas que no se exportan igual", () => {
    for (const f of FONDOS)
      for (const marca of MARCAS)
        for (const params of [paramsPorDefecto(f), Object.fromEntries(NOMBRES.map((k) => [k, f.params[k].max]))]) {
          const svg = svgDeFondo({ tipo: "codigo", id: f.id, params: params as never, variante: "primario" }, marca, LIENZOS.post, "x")!;
          expect(svg, f.id).toMatch(/^<svg [^>]*width="1080" height="1350"/);
          expect(svg, f.id).not.toMatch(/NaN|undefined|Infinity|<filter|feTurbulence|<mask|foreignObject|<image|style=/);
          // resvg tira si el SVG está mal formado; además el fondo tiene que tapar todo el lienzo.
          const { datos } = rasterizar(svg, 108);
          let transparentes = 0;
          for (let i = 3; i < datos.length; i += 4) if (datos[i] < 255) transparentes++;
          expect(transparentes, f.id).toBe(0);
        }
  });

  it("dos fondos en la misma página no comparten ids", () => {
    const f = FONDOS.find((x) => x.id === "aurora")!;
    const a = svgDeFondo({ tipo: "codigo", id: f.id, params: paramsPorDefecto(f) }, MARCAS[0], LIENZOS.post, "«r1»")!;
    const b = svgDeFondo({ tipo: "codigo", id: f.id, params: paramsPorDefecto(f) }, MARCAS[0], LIENZOS.post, "«r2»")!;
    const ids = (s: string) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids(a).length).toBeGreaterThan(0);
    expect(ids(a).some((id) => ids(b).includes(id))).toBe(false);
    expect(ids(a).every((id) => /^[a-zA-Z0-9_-]+$/.test(id))).toBe(true);
  });

  it("un id desconocido no dibuja nada", () => {
    expect(svgDeFondo({ tipo: "codigo", id: "no-existe", params: { intensidad: 0.5, escala: 1, angulo: 0, contraste: 0.5 } }, MARCAS[0], LIENZOS.post)).toBeNull();
  });
});
