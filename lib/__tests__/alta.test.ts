import { describe, expect, it } from "vitest";
import { armarEstudio, DATOS_VACIOS, validar, type DatosAlta } from "@/lib/alta";

const base: DatosAlta = {
  ...DATOS_VACIOS,
  plan: "avanzado",
  nombre: "Lumbre",
  rubro: "Gastronomía",
  email: "vos@lumbre.com",
  clave: "secreto1",
};

describe("sitio web del alta", () => {
  it("vacío no frena el avance", () => {
    expect(validar(base).web).toBeUndefined();
  });
  it("acepta una dirección que parece sitio y rechaza texto suelto", () => {
    expect(validar({ ...base, web: "tusitio.com.ar" }).web).toBeUndefined();
    expect(validar({ ...base, web: "sitio" }).web).toBe("Revisá la dirección");
  });
  it("guarda el sitio en el contacto y tolera borradores viejos sin el campo", () => {
    expect(armarEstudio({ ...base, web: " tusitio.com.ar " }, "lumbre").contacto.web).toBe("tusitio.com.ar");
    const viejo = { ...base } as Partial<DatosAlta>;
    delete viejo.web;
    expect(armarEstudio(viejo as DatosAlta, "lumbre").contacto.web).toBe("");
  });
});
