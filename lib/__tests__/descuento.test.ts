import { describe, expect, it } from "vitest";
import { conDescuento, normalizarCodigo, restaurarDesde } from "@/lib/mp/descuento";

describe("descuentos", () => {
  it("aplica el porcentaje y redondea a pesos", () => {
    expect(conDescuento(30_000, 20)).toBe(24_000);
    expect(conDescuento(45_000, 10)).toBe(40_500);
    expect(conDescuento(25_000, 33)).toBe(16_750);
  });
  it("vuelve al precio completo 3 días antes del cobro sin descuento", () => {
    // Primer cobro el 21/11, 3 meses con descuento: el cuarto cobro (sin descuento) es el 21/02; se restaura desde el 18/02.
    expect(restaurarDesde(new Date("2026-11-21T15:00:00Z"), 3)).toBe("2027-02-18");
    expect(restaurarDesde(new Date("2026-10-23T15:00:00Z"), 1)).toBe("2026-11-20");
  });
  it("normaliza el código", () => {
    expect(normalizarCodigo(" verano-20 ")).toBe("VERANO20");
    expect(normalizarCodigo("a".repeat(40))).toHaveLength(20);
  });
});
