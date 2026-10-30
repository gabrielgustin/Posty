import { describe, expect, it } from "vitest";
import { debeMostrarse, PASOS } from "@/lib/recorrido";

describe("recorrido de bienvenida", () => {
  const hoy = "2026-10-22";
  it("se muestra a una cuenta en prueba que no lo vio", () => {
    expect(debeMostrarse({ estado: "prueba", pruebaHasta: "2026-11-21" }, hoy)).toBe(true);
    expect(debeMostrarse({ estado: "prueba" }, hoy)).toBe(true);
  });
  it("no se muestra si ya lo vio, si no está en prueba o si la prueba terminó", () => {
    expect(debeMostrarse({ estado: "prueba", recorridoVisto: "2026-10-20" }, hoy)).toBe(false);
    expect(debeMostrarse({ estado: "activa" }, hoy)).toBe(false);
    expect(debeMostrarse({}, hoy)).toBe(false);
    expect(debeMostrarse({ estado: "prueba", pruebaHasta: "2026-10-01" }, hoy)).toBe(false);
  });
  it("no tiene paso propio del Corrector: vive dentro de Aprobación", () => {
    expect(PASOS.some((p) => p.ruta === "generador")).toBe(false);
    expect(PASOS).toHaveLength(7);
  });
  it("empieza y termina sin sección resaltada, y cada paso tiene su texto", () => {
    expect(PASOS[0].ruta).toBeUndefined();
    expect(PASOS.at(-1)?.ruta).toBeUndefined();
    expect(new Set(PASOS.map((p) => p.id)).size).toBe(PASOS.length);
    for (const p of PASOS) expect(p.titulo && p.texto).toBeTruthy();
  });
});
