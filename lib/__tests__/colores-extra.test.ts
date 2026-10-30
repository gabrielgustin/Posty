import { describe, expect, it } from "vitest";
import { razonContraste } from "@/lib/diseno/contraste";
import { coloresDePaleta } from "@/lib/diseno/editor";
import { colorExtraDe, elegirFondo, ID_LISO } from "@/lib/fondos/elegir";
import { coloresDeFondo } from "@/lib/fondos/registro";
import { extrasDe, paleta, variantePorId } from "@/lib/marca";
import type { Estudio } from "@/lib/tipos";

const marca = (coloresExtra?: string[]) =>
  ({ id: "m", tipografia: "poppins", rubro: "Heladería", colores: { primario: "#0A2A8C", secundario: "#E8EEF9", acento: "#E0262F", fondo: "#FFFFFF" }, coloresExtra }) as unknown as Estudio;

describe("colores extra de la marca", () => {
  it("se filtran: solo #rrggbb, sin repetir y hasta 6", () => {
    const e = extrasDe({ coloresExtra: ["#ff0000", "#FF0000", "rojo", "#12", "#00ff00", "#0000ff", "#111111", "#222222", "#333333", "#444444"] });
    expect(e).toEqual(["#FF0000", "#00FF00", "#0000FF", "#111111", "#222222", "#333333"]);
  });
  it("sobre cualquier color extra el texto se lee (4,5:1) y el acento se distingue (3:1) o es el texto", () => {
    const m = marca(["#FF8800"]);
    for (let n = 0; n < 200; n++) {
      const base = "#" + [0, 1, 2].map(() => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("").toUpperCase();
      const p = paleta(m, "primario", base);
      expect(p.fondo).toBe(base);
      expect(razonContraste(p.texto, base)).toBeGreaterThanOrEqual(4.5);
      expect(p.acento === p.texto || razonContraste(p.acento, base) >= 3).toBe(true);
    }
  });
  it("sin color extra, la paleta es la de siempre; un color inválido se ignora", () => {
    const m = marca();
    for (const v of ["primario", "secundario", "fondo"] as const) {
      expect(paleta(m, v, undefined)).toEqual(paleta(m, v));
      expect(paleta(m, v, "no-es-color")).toEqual(paleta(m, v));
    }
    expect(coloresDeFondo(m, "primario", 'red"/><script>').base).toBe("#0A2A8C");
    expect(coloresDeFondo(m, "primario", "#00AA55").base).toBe("#00AA55");
  });
  it("las piezas viejas no cambian: sin extras, ningún post lleva color", () => {
    for (let i = 0; i < 30; i++) expect(colorExtraDe(`p-${i}`, marca())).toEqual({});
    expect(variantePorId("p-1")).toBeDefined();
  });
  it("con extras, el reparto de posts incluye todos los extras y es repetible", () => {
    const m = marca(["#FF8800", "#00AA55"]);
    const usados = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const r = colorExtraDe(`p-mv${i}x`, m);
      expect(colorExtraDe(`p-mv${i}x`, m)).toEqual(r);
      if ("color" in r) usados.add(r.color);
    }
    expect([...usados].sort()).toEqual(["#00AA55", "#FF8800"]);
  });
  it("el fondo liso recorre primario, secundario y los extras", () => {
    const m = marca(["#FF8800"]);
    const usados: string[] = [];
    const vistos: (string | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
      const f = elegirFondo({ id: `p-${i}`, formato: "post" }, m, usados, { liso: true });
      usados.push(ID_LISO);
      vistos.push(f.color ?? f.variante);
    }
    expect(vistos).toEqual(["primario", "secundario", "#FF8800", "primario", "secundario", "#FF8800"]);
  });
  it("el editor ofrece los extras como «Tu color N» y sin repetir", () => {
    const lista = coloresDePaleta(marca(["#FF8800", "#ffffff"]));
    expect(lista.find((c) => c.nombre === "Tu color 1")?.hex).toBe("#FF8800");
    expect(lista.filter((c) => c.hex.toUpperCase() === "#FFFFFF")).toHaveLength(1);
  });
});
