import { describe, expect, it } from "vitest";
import { formatearCodigo, mensajeDeErrorAlta, mensajeDeEstado, normalizarCodigo, esDireccionEnUso } from "@/lib/invitaciones";

describe("invitaciones", () => {
  it("normaliza el código", () => {
    expect(normalizarCodigo(" k7qmp-3xr9t ")).toBe("K7QMP3XR9T");
  });
  it("formatea con guion", () => {
    expect(formatearCodigo("k7qmp3xr9t")).toBe("K7QMP-3XR9T");
    expect(formatearCodigo("k7q")).toBe("K7Q");
  });
  it("mapea los errores de crear_cuenta", () => {
    expect(mensajeDeErrorAlta(new Error("Esta invitación ya se usó"))).toBe(mensajeDeEstado("usada"));
    expect(mensajeDeErrorAlta(new Error("La invitación venció"))).toBe(mensajeDeEstado("vencida"));
    expect(mensajeDeErrorAlta(new Error("Necesitás una invitación"))).toBe(mensajeDeEstado("sin-codigo"));
    expect(mensajeDeErrorAlta(new Error("Código de invitación no válido"))).toBe(mensajeDeEstado("invalida"));
    expect(mensajeDeErrorAlta(new Error("Esta invitación es para otro email"))).toContain("otro email");
    expect(mensajeDeErrorAlta(new Error("x"))).toBe("");
  });
  it("detecta dirección en uso", () => {
    expect(esDireccionEnUso(new Error("Esa dirección ya está en uso"))).toBe(true);
    expect(esDireccionEnUso(new Error("otra cosa"))).toBe(false);
  });
});
