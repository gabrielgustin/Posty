import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { avisoDePrueba, fechaLarga } from "@/lib/mp/aviso";
import { decidirEstado, estadoDeMP } from "@/lib/mp/estado";
import { verificarFirma } from "@/lib/mp/firma";
import { inicioDeCobro } from "@/lib/mp/inicio";
import { montoMensual } from "@/lib/mp/monto";

const firmar = (secreto: string, id: string, req: string, ts: string) =>
  createHmac("sha256", secreto).update(`id:${id};request-id:${req};ts:${ts};`).digest("hex");

describe("firma del webhook", () => {
  const base = { secreto: "s3creto", requestId: "req-1", dataId: "ABC123" };
  const v1 = firmar("s3creto", "abc123", "req-1", "1700000000"); // el id alfanumérico va en minúsculas

  it("acepta una firma válida", () => {
    expect(verificarFirma({ ...base, firma: `ts=1700000000,v1=${v1}` })).toBe(true);
  });
  it("rechaza id, secreto o cuerpo alterados", () => {
    expect(verificarFirma({ ...base, dataId: "OTRO", firma: `ts=1700000000,v1=${v1}` })).toBe(false);
    expect(verificarFirma({ ...base, secreto: "malo", firma: `ts=1700000000,v1=${v1}` })).toBe(false);
    expect(verificarFirma({ ...base, firma: `ts=1700000001,v1=${v1}` })).toBe(false);
  });
  it("rechaza cabeceras ausentes o mal formadas", () => {
    expect(verificarFirma({ ...base, firma: null })).toBe(false);
    expect(verificarFirma({ ...base, firma: "basura" })).toBe(false);
    expect(verificarFirma({ ...base, secreto: "", firma: `ts=1,v1=${v1}` })).toBe(false);
  });
});

describe("estado de la cuenta", () => {
  const entrada = { actual: "prueba", suscripcion: null, pruebaVencida: false, pagoAlDia: false } as const;

  it("mapea los estados de Mercado Pago", () => {
    expect(estadoDeMP("authorized")).toBe("autorizada");
    expect(estadoDeMP("paused")).toBe("pausada");
    expect(estadoDeMP("cancelled")).toBe("cancelada");
    expect(estadoDeMP("pending")).toBe("pendiente");
    expect(estadoDeMP(undefined)).toBe("pendiente");
  });
  it("un cobro aprobado activa; si ya está activa no toca nada", () => {
    expect(decidirEstado({ ...entrada, pagoAlDia: true })).toBe("activa");
    expect(decidirEstado({ ...entrada, actual: "suspendida", pagoAlDia: true })).toBe("activa");
    expect(decidirEstado({ ...entrada, actual: "activa", pagoAlDia: true })).toBeNull();
  });
  it("una suspensión manual no se deshace sola, aunque haya un cobro al día", () => {
    const manual = { ...entrada, actual: "suspendida", suspensionManual: true } as const;
    expect(decidirEstado({ ...manual, pagoAlDia: true })).toBeNull();
    expect(decidirEstado({ ...manual, actual: "suspendida", suspensionManual: false, pagoAlDia: true })).toBe("activa");
  });
  it("autorizar la tarjeta durante la prueba no activa", () => {
    expect(decidirEstado({ ...entrada, suscripcion: "autorizada" })).toBeNull();
  });
  it("prueba vencida sin cobro se suspende", () => {
    expect(decidirEstado({ ...entrada, pruebaVencida: true })).toBe("suspendida");
    expect(decidirEstado({ ...entrada, suscripcion: "autorizada", pruebaVencida: true })).toBe("suspendida");
  });
  it("cuenta activa: solo se suspende con suscripción pausada o cancelada y sin cobro al día", () => {
    const activa = { ...entrada, actual: "activa" } as const;
    expect(decidirEstado({ ...activa, suscripcion: "cancelada" })).toBe("suspendida");
    expect(decidirEstado({ ...activa, suscripcion: "pausada" })).toBe("suspendida");
    expect(decidirEstado({ ...activa, suscripcion: null })).toBeNull(); // cobro manual
    expect(decidirEstado({ ...activa, suscripcion: "autorizada" })).toBeNull();
  });
});

describe("monto mensual", () => {
  it("planes individuales, con precio del dueño si lo fijó", () => {
    expect(montoMensual("inicial", null, null)).toBe(30_000);
    expect(montoMensual("avanzado", null, { precios: { avanzado: 50_000 } })).toBe(50_000);
    expect(montoMensual("avanzado", null, { precios: { avanzado: null } })).toBe(45_000);
  });
  it("Multimarcas sale de la cantidad de marcas y del reel", () => {
    expect(montoMensual("avanzado", { marcasContratadas: 3 }, null)).toBe(75_000);
    expect(montoMensual("avanzado", { marcasContratadas: 3, reelMensual: true }, null)).toBe(97_500);
    expect(montoMensual("avanzado", { marcasContratadas: 7 }, null)).toBe(170_000);
  });
});

describe("inicio del cobro", () => {
  const ahora = Date.parse("2026-10-21T12:00:00-03:00");
  it("sin prueba ni período pagado, cobra desde ya", () => {
    expect(inicioDeCobro(undefined, null, ahora)).toBeNull();
    expect(inicioDeCobro("2026-10-01", "2026-10-15", ahora)).toBeNull(); // fechas pasadas
  });
  it("usa la fecha futura más lejana entre prueba y período pagado", () => {
    expect(inicioDeCobro("2026-11-10", null, ahora)?.toISOString().slice(0, 10)).toBe("2026-11-10");
    expect(inicioDeCobro("2026-11-10", "2026-11-21", ahora)?.toISOString().slice(0, 10)).toBe("2026-11-21");
    expect(inicioDeCobro(undefined, "2026-11-21", ahora)?.toISOString().slice(0, 10)).toBe("2026-11-21");
  });
  it("una fecha dentro del margen de 10 minutos ya no cuenta como futura", () => {
    expect(inicioDeCobro(undefined, "2026-10-21", Date.parse("2026-10-21T11:55:00-03:00"))).toBeNull();
  });
});

describe("recordatorio de la prueba", () => {
  const hoy = "2026-11-01";
  it("avisa según los días que faltan", () => {
    expect(avisoDePrueba("2026-11-21", "prueba", false, hoy)).toEqual({ nivel: "suave", dias: 20 });
    expect(avisoDePrueba("2026-11-08", "prueba", false, hoy)?.nivel).toBe("urgente");
    expect(avisoDePrueba("2026-11-02", "prueba", false, hoy)?.nivel).toBe("urgente");
    expect(avisoDePrueba("2026-11-01", "prueba", false, hoy)?.nivel).toBe("urgente");
    expect(avisoDePrueba("2026-10-30", "prueba", false, hoy)).toEqual({ nivel: "vencida", dias: -2 });
  });
  it("no avisa sin prueba, con el débito autorizado o fuera de la prueba", () => {
    expect(avisoDePrueba(undefined, "prueba", false, hoy)).toBeNull();
    expect(avisoDePrueba("2026-11-21", "prueba", true, hoy)).toBeNull();
    expect(avisoDePrueba("2026-11-21", "activa", false, hoy)).toBeNull();
  });
  it("escribe la fecha en castellano", () => {
    expect(fechaLarga("2026-11-21")).toBe("21 de noviembre de 2026");
    expect(fechaLarga("2027-01-05")).toBe("5 de enero de 2027");
  });
});
