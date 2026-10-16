import { describe, expect, it } from "vitest";
import {
  ajustarContraste,
  aRGB,
  cumpleContraste,
  luminanciaRelativa,
  oscurecer,
  razonContraste,
  TINTA,
} from "../contraste";

describe("luminancia y razón de contraste", () => {
  it("negro y blanco son los extremos", () => {
    expect(luminanciaRelativa("#000000")).toBe(0);
    expect(luminanciaRelativa("#FFFFFF")).toBe(1);
    expect(razonContraste("#000", "#fff")).toBeCloseTo(21, 5);
  });

  it("el orden de los colores no importa y un color consigo mismo da 1", () => {
    expect(razonContraste("#1A73E8", "#FFFFFF")).toBeCloseTo(razonContraste("#FFFFFF", "#1A73E8"), 10);
    expect(razonContraste("#EB654D", "#EB654D")).toBe(1);
  });

  it("reproduce los casos conocidos de WCAG", () => {
    // #767676 es el gris más claro que cumple 4.5 sobre blanco; #777777 ya no.
    expect(razonContraste("#767676", "#FFFFFF")).toBeCloseTo(4.54, 2);
    expect(razonContraste("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
    expect(cumpleContraste("#767676", "#FFFFFF")).toBe(true);
    expect(cumpleContraste("#777777", "#FFFFFF")).toBe(false);
    // Rojo puro sobre blanco: 4.0, alcanza solo para títulos grandes.
    expect(razonContraste("#FF0000", "#FFFFFF")).toBeCloseTo(3.998, 2);
    expect(cumpleContraste("#FF0000", "#FFFFFF", "grande")).toBe(true);
    expect(cumpleContraste("#FF0000", "#FFFFFF", "normal")).toBe(false);
  });

  it("acepta colores cortos y rechaza los inválidos", () => {
    expect(aRGB("#abc")).toEqual([170, 187, 204]);
    expect(() => aRGB("rojo")).toThrow();
  });

  it("oscurecer mezcla con negro", () => {
    expect(oscurecer("#FFFFFF", 0)).toBe("#FFFFFF");
    expect(oscurecer("#FFFFFF", 1)).toBe("#000000");
    expect(oscurecer("#FFFFFF", 0.5)).toBe("#808080");
  });
});

describe("ajuste automático", () => {
  it("no cambia nada si ya cumple", () => {
    const r = ajustarContraste({ texto: "#FFFFFF", fondo: "#072740" });
    expect(r.tipo).toBe("ok");
    expect(r.texto).toBe("#FFFFFF");
  });

  it("cambia a tinta sobre un fondo claro", () => {
    const r = ajustarContraste({ texto: "#FFFFFF", fondo: "#E4DFD2" });
    expect(r).toMatchObject({ tipo: "texto", texto: TINTA });
    expect(r.razon).toBeGreaterThanOrEqual(4.5);
  });

  it("cambia a blanco sobre un fondo oscuro", () => {
    const r = ajustarContraste({ texto: "#16181C", fondo: "#203040" });
    expect(r).toMatchObject({ tipo: "texto", texto: "#FFFFFF" });
  });

  it("usa la tinta de la marca cuando se la pasa", () => {
    const r = ajustarContraste({ texto: "#EEEEEE", fondo: "#F5F0E6", tinta: "#072740" });
    expect(r).toMatchObject({ tipo: "texto", texto: "#072740" });
  });

  it("pide una capa con la opacidad mínima cuando ningún color alcanza", () => {
    // Gris medio: el blanco da 4.48 y la tinta tampoco llega a 4.5.
    const fondo = "#777777";
    const r = ajustarContraste({ texto: "#FFFFFF", fondo, tinta: "#333333" });
    expect(r.tipo).toBe("capa");
    if (r.tipo !== "capa") return;
    expect(r.texto).toBe("#FFFFFF");
    expect(cumpleContraste("#FFFFFF", oscurecer(fondo, r.opacidad))).toBe(true);
    // Un 1 % menos ya no alcanza: es la mínima.
    expect(cumpleContraste("#FFFFFF", oscurecer(fondo, r.opacidad - 0.01))).toBe(false);
  });

  it("para títulos grandes pide menos", () => {
    const normal = ajustarContraste({ texto: "#FFFFFF", fondo: "#B0B0B0", tinta: "#666666" });
    const grande = ajustarContraste({ texto: "#FFFFFF", fondo: "#B0B0B0", tinta: "#666666", nivel: "grande" });
    expect(normal.tipo).toBe("capa");
    expect(grande.tipo).toBe("capa");
    if (normal.tipo === "capa" && grande.tipo === "capa") expect(grande.opacidad).toBeLessThan(normal.opacidad);
  });
});
