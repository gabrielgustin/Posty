import { describe, expect, it } from "vitest";
import { FONDOS, paramsPorDefecto, svgDeFondo } from "../registro";

// S-01: el SVG de un fondo se inserta como HTML, así que un color del perfil no puede traer marcado ajeno.
describe("colores hostiles del perfil", () => {
  it("ningún fondo deja pasar marcado ajeno", () => {
    const malo = '#fff"/><script id="pwn">1</script><rect fill="';
    const estudio = { colores: { primario: malo, secundario: malo, fondo: malo, acento: malo } };
    for (const f of FONDOS) {
      const svg = svgDeFondo({ tipo: "codigo", id: f.id, params: paramsPorDefecto(f) }, estudio, { ancho: 1080, alto: 1350 });
      expect(svg ?? "").not.toContain("pwn");
    }
  });
});
