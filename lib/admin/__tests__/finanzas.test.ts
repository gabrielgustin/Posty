import { describe, expect, it } from "vitest";
import {
  calcularMes,
  calcularPorCliente,
  cotizacionDe,
  mesesEntre,
  puntoEquilibrio,
  serieMeses,
  sumarMeses,
  type CobroFin,
  type DatosFinanzas,
  type UsoMes,
} from "../finanzas";

const base = (parcial: Partial<DatosFinanzas> = {}): DatosFinanzas => ({
  costosFijos: [],
  impuestos: [],
  cotizaciones: [],
  cobros: [],
  uso: [],
  comisionPct: 0,
  ...parcial,
});
const cobro = (cuentaId: string, mes: string, monto: number, extra: Partial<CobroFin> = {}): CobroFin => ({
  cuentaId,
  mes,
  monto,
  estado: "pagado",
  ...extra,
});
const uso = (cuentaId: string, mes: string, costoUsd: number, enPrueba = false): UsoMes => ({
  cuentaId,
  mes,
  categoria: "texto",
  costoUsd,
  enPrueba,
});
const M = "2026-10";

describe("meses", () => {
  it("suma y recorre meses cruzando el año", () => {
    expect(sumarMeses("2026-11", 3)).toBe("2027-02");
    expect(sumarMeses("2026-01", -1)).toBe("2025-12");
    expect(mesesEntre("2026-11", "2027-01")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(mesesEntre("2026-05", "2026-04")).toEqual([]);
  });
});

describe("mes simple con 2 clientes", () => {
  // I = 10000 + 20000 = 30000. C = 5% = 1500. T = 3% = 900. V = (2 + 1) USD × 1000 = 3000. F = 6000 (monotributo).
  // GN = 30000 − 1500 − 900 − 3000 − 6000 = 18600; margen = 62%.
  // Por cliente (fijo 3000 cada uno): a = 10000 − 500 − 300 − 2000 − 3000 = 4200; b = 20000 − 1000 − 600 − 1000 − 3000 = 14400.
  // Equilibrio: precio 15000, C̄ 750, T̄ 450, V̄ 1500 → aporte 12300; 6000 / 12300 = 0,49 → 1 cliente.
  const datos = base({
    comisionPct: 5,
    cobros: [cobro("a", M, 10000), cobro("b", M, 20000), cobro("a", M, 5000, { estado: "vencido" })],
    impuestos: [{ concepto: "IIBB", porcentaje: 3, desde: "2026-01" }],
    cotizaciones: [{ mes: M, pesosPorUsd: 1000 }],
    uso: [uso("a", M, 2), uso("b", M, 1)],
    costosFijos: [{ concepto: "Monotributo", monto: 6000, moneda: "ARS", desde: "2026-01" }],
  });
  it("calcula el mes", () => {
    const f = calcularMes(datos, M);
    expect(f).toMatchObject({ ingresos: 30000, comision: 1500, impuestos: 900, costoIa: 3000, costosFijos: 6000, gananciaNeta: 18600, margenNeto: 62, clientesPagan: 2 });
    expect(f.cotizacionEstimada).toBe(false);
  });
  it("reparte por cliente y cierra con el total", () => {
    const c = calcularPorCliente(datos, M);
    expect(c.map((x) => [x.clave, x.gananciaNeta])).toEqual([["b", 14400], ["a", 4200]]);
    expect(c.reduce((s, x) => s + x.gananciaNeta, 0)).toBe(18600);
  });
  it("punto de equilibrio", () => {
    expect(puntoEquilibrio(datos, M)).toMatchObject({ precioMedio: 15000, comisionMedia: 750, impuestoMedio: 450, iaMedia: 1500, aporteMedio: 12300, clientesNecesarios: 1 });
  });
  it("equilibrio redondea hacia arriba", () => {
    // Fijos 40000 / aporte 12300 = 3,25 → 4 clientes.
    const d = base({ ...datos, costosFijos: [{ concepto: "x", monto: 40000, moneda: "ARS", desde: "2026-01" }] });
    expect(puntoEquilibrio(d, M).clientesNecesarios).toBe(4);
  });
});

describe("dólar", () => {
  it("costo fijo en USD con la cotización del mes", () => {
    // 20 USD × 1250 = 25000 + 6000 ARS = 31000. Sin ingresos: GN = −31000.
    const d = base({
      cotizaciones: [{ mes: M, pesosPorUsd: 1250 }, { mes: "2026-09", pesosPorUsd: 900 }],
      costosFijos: [
        { concepto: "Vercel", monto: 20, moneda: "USD", desde: "2026-01" },
        { concepto: "Monotributo", monto: 6000, moneda: "ARS", desde: "2026-01" },
      ],
    });
    expect(calcularMes(d, M)).toMatchObject({ costosFijos: 31000, cotizacion: 1250, gananciaNeta: -31000 });
  });
  it("mes sin cotización usa la del último mes anterior y la marca estimada", () => {
    // 10 USD × 900 (agosto) = 9000.
    const d = base({
      cotizaciones: [{ mes: "2026-08", pesosPorUsd: 900 }, { mes: "2026-07", pesosPorUsd: 700 }, { mes: "2026-12", pesosPorUsd: 2000 }],
      costosFijos: [{ concepto: "Supabase", monto: 10, moneda: "USD", desde: "2026-01" }],
    });
    expect(cotizacionDe(d, M)).toEqual({ valor: 900, estimada: true });
    expect(calcularMes(d, M)).toMatchObject({ costosFijos: 9000, cotizacion: 900, cotizacionEstimada: true });
  });
  it("sin ninguna cotización usa la actual de ajustes; sin eso, error claro", () => {
    const fijo = [{ concepto: "x", monto: 10, moneda: "USD" as const, desde: "2026-01" }];
    expect(cotizacionDe(base({ cotizacionActual: 1100, costosFijos: fijo }), M)).toEqual({ valor: 1100, estimada: true });
    expect(() => calcularMes(base({ costosFijos: fijo }), M)).toThrow(/cotización del dólar/);
  });
  it("un mes sin nada en dólares no exige cotización", () => {
    expect(calcularMes(base({ cobros: [cobro("a", M, 100)] }), M).cotizacion).toBeNull();
  });
});

describe("impuestos con vigencia", () => {
  // IIBB 3% hasta 2026-06; desde 2026-07 IIBB 4% y Ganancias 1%.
  const d = base({
    cobros: [cobro("a", "2026-06", 10000), cobro("a", "2026-07", 10000)],
    impuestos: [
      { concepto: "IIBB", porcentaje: 3, desde: "2026-01", hasta: "2026-06" },
      { concepto: "IIBB", porcentaje: 4, desde: "2026-07" },
      { concepto: "Ganancias", porcentaje: 1, desde: "2026-07" },
    ],
  });
  it("cambia a mitad de año", () => {
    expect(calcularMes(d, "2026-06").impuestos).toBe(300);
    const jul = calcularMes(d, "2026-07");
    expect(jul.impuestos).toBe(500);
    expect(jul.detalleImpuestos).toEqual([{ concepto: "IIBB", monto: 400 }, { concepto: "Ganancias", monto: 100 }]);
    expect(calcularMes(d, "2025-12").impuestos).toBe(0);
  });
});

describe("comisión", () => {
  it("usa la real del cobro y, si no está cargada, el porcentaje (una real en 0 vale 0)", () => {
    // 300 real + 20000 × 5% = 1000 + 0 real = 1300.
    const d = base({ comisionPct: 5, cobros: [cobro("a", M, 10000, { comision: 300 }), cobro("b", M, 20000), cobro("c", M, 5000, { comision: 0 })] });
    expect(calcularMes(d, M).comision).toBe(1300);
  });
});

describe("grupo Multimarcas", () => {
  // Grupo g (cuentas m1 y m2: 10000 + 10000) cuenta como 1; "otro" paga 20000. N = 2, fijos 6000 → 3000 cada uno.
  // La cuenta m3 (sin cobro, del grupo g) gastó 1 USD × 1000. Grupo: 20000 − 1000 − 3000 = 16000; otro: 20000 − 3000 = 17000.
  const d = base({
    grupos: { m1: "g", m2: "g", m3: "g" },
    cobros: [cobro("m1", M, 10000, { grupo: "g" }), cobro("m2", M, 10000, { grupo: "g" }), cobro("otro", M, 20000)],
    cotizaciones: [{ mes: M, pesosPorUsd: 1000 }],
    uso: [uso("m3", M, 1)],
    costosFijos: [{ concepto: "x", monto: 6000, moneda: "ARS", desde: "2026-01" }],
  });
  it("cuenta como un solo cliente y suma el uso de sus cuentas", () => {
    expect(calcularMes(d, M)).toMatchObject({ clientesPagan: 2, gananciaNeta: 33000 });
    const c = calcularPorCliente(d, M);
    expect(c.map((x) => [x.clave, x.ingresos, x.costoIa, x.gananciaNeta])).toEqual([["otro", 20000, 0, 17000], ["g", 20000, 1000, 16000]]);
    expect(c[1].cuentaIds.sort()).toEqual(["m1", "m2", "m3"]);
  });
});

describe("cuentas en prueba", () => {
  // I = 10000; V pagantes = 1 USD × 1000 = 1000; V pruebas = 2 USD × 1000 = 2000. GN = 10000 − 3000 = 7000.
  it("su IA va a costoPruebas y resta en la ganancia", () => {
    const d = base({ cobros: [cobro("a", M, 10000)], cotizaciones: [{ mes: M, pesosPorUsd: 1000 }], uso: [uso("a", M, 1), uso("prueba", M, 2, true)] });
    expect(calcularMes(d, M)).toMatchObject({ costoIa: 3000, costoIaPagantes: 1000, costoPruebas: 2000, gananciaNeta: 7000, clientesPagan: 1 });
    expect(calcularPorCliente(d, M)).toHaveLength(1);
  });
});

describe("mes sin ingresos", () => {
  it("margen y equilibrio en null", () => {
    const d = base({ costosFijos: [{ concepto: "x", monto: 5000, moneda: "ARS", desde: "2026-01" }] });
    expect(calcularMes(d, M)).toMatchObject({ ingresos: 0, gananciaNeta: -5000, margenNeto: null, clientesPagan: 0 });
    expect(puntoEquilibrio(d, M).clientesNecesarios).toBeNull();
    expect(calcularPorCliente(d, M)).toEqual([]);
  });
  it("equilibrio null si cada cliente cuesta más de lo que paga", () => {
    const d = base({ cobros: [cobro("a", M, 1000)], cotizaciones: [{ mes: M, pesosPorUsd: 1000 }], uso: [uso("a", M, 2)] });
    expect(puntoEquilibrio(d, M).clientesNecesarios).toBeNull();
  });
});

describe("serie de 12 meses", () => {
  // Cada mes: cobro 10000, fijo 1000, sin comisión ni impuestos → GN 9000.
  const meses = mesesEntre("2025-11", "2026-10");
  const d = base({ cobros: meses.map((m) => cobro("a", m, 10000)), costosFijos: [{ concepto: "x", monto: 1000, moneda: "ARS", desde: "2025-01" }] });
  it("devuelve 12 filas ordenadas", () => {
    const s = serieMeses(d, M, 12);
    expect(s).toHaveLength(12);
    expect(s[0].mes).toBe("2025-11");
    expect(s[11].mes).toBe(M);
    expect(s.every((f) => f.gananciaNeta === 9000)).toBe(true);
  });
});

describe("datos de ejemplo", () => {
  it("son coherentes y calculan sin errores", async () => {
    const { finanzasDeEjemplo } = await import("../finanzas-base");
    const d = finanzasDeEjemplo(M, 12);
    expect(d.ejemplo).toBe(true);
    const s = serieMeses(d, M, 12);
    expect(s).toHaveLength(12);
    expect(s[11].clientesPagan).toBeGreaterThan(0);
    expect(s.every((f) => f.costoPruebas > 0)).toBe(true);
  });
});
