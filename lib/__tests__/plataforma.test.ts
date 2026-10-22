import { describe, expect, it } from "vitest";
import { conNombre, plataformaDeCuenta, plataformaDelHost } from "@/lib/plataforma";

describe("plataformas (marca blanca)", () => {
  it("reconoce el dominio del revendedor, con o sin www y puerto", () => {
    expect(plataformaDelHost("tucontenido.com.ar").id).toBe("tucontenido");
    expect(plataformaDelHost("WWW.tucontenido.com.ar").id).toBe("tucontenido");
    expect(plataformaDelHost("tucontenido.localhost:3900").id).toBe("tucontenido");
  });
  it("todo lo demás es Posty", () => {
    expect(plataformaDelHost("www.posty.com.ar").id).toBe("posty");
    expect(plataformaDelHost("localhost:3900").id).toBe("posty");
    expect(plataformaDelHost("tucontenido.com.ar.otro.com").id).toBe("posty");
    expect(plataformaDelHost(null).id).toBe("posty");
  });
  it("la cuenta sin revendedor o con uno desconocido es de Posty", () => {
    expect(plataformaDeCuenta("tucontenido").id).toBe("tucontenido");
    expect(plataformaDeCuenta(undefined).id).toBe("posty");
    expect(plataformaDeCuenta("toString").id).toBe("posty");
  });
  it("cambia el nombre en los textos", () => {
    expect(conNombre("¡Bienvenido a Posty!", plataformaDelHost("tucontenido.com.ar"))).toBe("¡Bienvenido a Tu Contenido!");
    expect(conNombre("¡Bienvenido a Posty!", plataformaDelHost("posty.com.ar"))).toBe("¡Bienvenido a Posty!");
  });
});
