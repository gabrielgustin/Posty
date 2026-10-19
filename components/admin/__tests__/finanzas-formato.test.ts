import { describe, expect, it } from "vitest";
import { leerNumero, porcentaje, usdFin } from "../finanzas-formato";

describe("formato de finanzas", () => {
  it("lee números en formato argentino y simple", () => {
    expect(leerNumero("1.250,5")).toBe(1250.5);
    expect(leerNumero("1250.5")).toBe(1250.5);
    expect(leerNumero("")).toBeNull();
    expect(leerNumero("abc")).toBeNull();
  });
  it("usa 4 decimales en USD muy chicos", () => {
    expect(usdFin(0.002)).toContain("0,0020");
    expect(usdFin(12.5)).toContain("12,50");
  });
  it("porcentaje sin dato", () => expect(porcentaje(null)).toBe("—"));
});
