import { describe, expect, it } from "vitest";
import { enlaceInicio } from "@/components/landing/contenido";
import { formatoPesos, MARCAS_MAXIMAS, MARCAS_MINIMAS, PRECIO_REEL_POR_MARCA, precioCm } from "@/lib/precios";

// El contador de la landing (3 a 10 marcas, con y sin reel) muestra precioCm tal cual y manda a /alta con esos datos.
describe("plan Agencia en la landing", () => {
  it("cubre de 3 a 10 marcas", () => {
    expect([MARCAS_MINIMAS, MARCAS_MAXIMAS]).toEqual([3, 10]);
  });

  it("el reel suma lo mismo por cada marca", () => {
    for (let m = MARCAS_MINIMAS; m <= MARCAS_MAXIMAS; m++) {
      expect(precioCm(m, undefined, undefined, true) - precioCm(m)).toBe(PRECIO_REEL_POR_MARCA * m);
    }
  });

  it("el precio sube con cada marca y se escribe en pesos argentinos", () => {
    for (let m = MARCAS_MINIMAS + 1; m <= MARCAS_MAXIMAS; m++) expect(precioCm(m)).toBeGreaterThan(precioCm(m - 1));
    expect(formatoPesos(precioCm(MARCAS_MINIMAS))).toMatch(/^\$\s?\d{1,3}(\.\d{3})+$/);
  });

  it("el botón lleva el plan, las marcas y el reel al alta", () => {
    expect(enlaceInicio("community-manager", 5, true)).toBe("/alta?plan=community-manager&marcas=5&reel=1");
    expect(enlaceInicio("community-manager", 3, false)).toBe("/alta?plan=community-manager&marcas=3");
  });
});
