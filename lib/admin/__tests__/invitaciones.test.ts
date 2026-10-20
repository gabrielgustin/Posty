import { describe, expect, it } from "vitest";
import { enlaceDeInvitacion, enlaceDeWhatsApp, estadoDeInvitacion, fechaCorta, formatearCodigo, mensajeDeWhatsApp, validarNueva } from "../invitaciones-base";

const ahora = new Date("2026-10-19T15:00:00Z");

describe("estadoDeInvitacion", () => {
  it("pendiente si no venció", () => expect(estadoDeInvitacion({ estado: "pendiente", vence: "2026-10-25T12:00:00Z" }, ahora)).toBe("pendiente"));
  it("vencida si la fecha pasó", () => expect(estadoDeInvitacion({ estado: "pendiente", vence: "2026-10-01T12:00:00Z" }, ahora)).toBe("vencida"));
  it("usada y revocada mandan sobre la fecha", () => {
    expect(estadoDeInvitacion({ estado: "usada", vence: "2026-10-01T12:00:00Z" }, ahora)).toBe("usada");
    expect(estadoDeInvitacion({ estado: "revocada", vence: "2026-11-01T12:00:00Z" }, ahora)).toBe("revocada");
  });
});

describe("enlace y mensaje", () => {
  it("arma el enlace sin guion", () => expect(enlaceDeInvitacion("ABCDE-12345")).toBe("https://www.posty.com.ar/alta?inv=ABCDE12345"));
  it("formatea el código", () => {
    expect(formatearCodigo("abcde12345")).toBe("ABCDE-12345");
    expect(formatearCodigo("ABCDE-12345")).toBe("ABCDE-12345");
  });
  it("fecha corta dd/mm", () => expect(fechaCorta("2026-10-25T15:00:00Z")).toBe("25/10"));
  it("mensaje de WhatsApp", () => {
    const m = mensajeDeWhatsApp({ vence: "2026-10-25T15:00:00Z" }, "https://x/alta?inv=A");
    expect(m).toContain("https://x/alta?inv=A");
    expect(m).toContain("vence el 25/10");
    expect(enlaceDeWhatsApp(m)).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });
});

describe("validarNueva", () => {
  const ok = { plan: "inicial" as const, marcas: null, reel: false, email: "", diasValidez: 7, diasPrueba: 30, nota: "" };
  it("acepta lo básico", () => expect(validarNueva(ok)).toBeNull());
  it("rechaza marcas fuera de 3–10", () => expect(validarNueva({ ...ok, marcas: 2 })).not.toBeNull());
  it("rechaza prueba fuera de 0–90", () => expect(validarNueva({ ...ok, diasPrueba: 91 })).not.toBeNull());
  it("rechaza email raro", () => expect(validarNueva({ ...ok, email: "a@b" })).not.toBeNull());
});
