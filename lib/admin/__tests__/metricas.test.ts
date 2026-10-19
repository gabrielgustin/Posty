import { describe, expect, it } from "vitest";
import { AJUSTES_INICIALES } from "../almacen";
import { calcularCliente, COSTO_USD, consumoDelMes, dolares, sumarConsumo, usoVacio, type UsoReal } from "../metricas";
import type { Estudio, Pieza } from "@/lib/tipos";

const estudio = { id: "ana", slug: "ana", plan: "inicial", nombre: "Ana" } as unknown as Estudio;
const pieza = (fecha: string) => ({ estudioId: "ana", fecha, formato: "post", estado: "pendiente", actualizada: fecha }) as unknown as Pieza;
const uso = (texto: number, video = 0) => {
  const u = usoVacio();
  u.texto = { pedidos: 10, usd: texto };
  if (video) u.video = { pedidos: 1, usd: video };
  return u;
};

describe("consumo con uso real", () => {
  it("usa la suma real por categoría cuando hay filas", () => {
    const c = consumoDelMes("ana", [pieza("2026-10-02")], [], "2026-10", uso(0.006, 0.3));
    expect(c.real).toBe(true);
    expect(c.usd).toBeCloseTo(0.306);
    expect(c.pedidos).toBe(11);
    expect(c.porCategoria.video.usd).toBe(0.3);
  });
  it("sin filas cae a la estimación y la marca", () => {
    const c = consumoDelMes("ana", [pieza("2026-10-02")], [], "2026-10", null);
    expect(c.real).toBe(false);
    expect(c.usd).toBeCloseTo(COSTO_USD.post);
    expect(c.porCategoria.texto.usd).toBeCloseTo(COSTO_USD.post);
  });
  it("las estimaciones de respaldo son del orden de Haiku 5.5", () => {
    for (const v of Object.values(COSTO_USD)) expect(v).toBeLessThan(0.01);
  });
});

describe("calcularCliente y resumen", () => {
  const real: UsoReal = { mes: { ana: uso(0.01) }, anterior: {}, total: { ana: uso(0.05) } };
  it("el costo y el margen salen del gasto real", () => {
    const aj = { ...AJUSTES_INICIALES, cotizacion: 1000, precios: { inicial: 10000, avanzado: null } };
    const c = calcularCliente(estudio, "prueba", [], [], aj, "2026-10", Date.parse("2026-10-15"), undefined, real);
    expect(c.consumo.real).toBe(true);
    expect(c.costo).toBeCloseTo(10);
    expect(c.margen).toBeCloseTo(9990);
    expect(c.totalUsd).toBeCloseTo(0.05);
    expect(c.anterior.real).toBe(false);
  });
  it("suma por categoría y cuenta estimadas", () => {
    const a = calcularCliente(estudio, "activa", [], [], AJUSTES_INICIALES, "2026-10", 0, undefined, real);
    const b = calcularCliente({ ...estudio, id: "b", slug: "b" }, "activa", [], [], AJUSTES_INICIALES, "2026-10", 0, undefined, real);
    const r = sumarConsumo([a, b]);
    expect(r.usd).toBeCloseTo(0.01);
    expect(r.estimadas).toBe(1);
    expect(r.porCategoria.texto.pedidos).toBe(10);
  });
});

describe("dolares", () => {
  it("muestra 4 decimales por debajo de un centavo", () => {
    expect(dolares(0.0006)).toContain("0,0006");
    expect(dolares(0)).toContain("0,00");
    expect(dolares(1.5)).toContain("1,50");
  });
});
