import { describe, expect, it } from "vitest";
import { fuentes } from "@/lib/marca";
import { cssDePropias, extensionValida, fuenteValida, nombreDeArchivo, propiaDe } from "@/lib/fuentes-propias";
import type { Estudio } from "@/lib/tipos";

const buena = { id: "abc123", nombre: "Mi Tipografía", datos: "data:font/woff2;base64,AAAAAQAB" };
const marca = (extra: Partial<Estudio> = {}) => ({ tipografia: "u:abc123", tipografiaTexto: "inter", fuentesPropias: [buena], ...extra }) as unknown as Estudio;

describe("tipografías propias", () => {
  it("valida id, nombre y datos con listas blancas", () => {
    expect(fuenteValida(buena)).toBe(true);
    expect(fuenteValida({ ...buena, id: "a b" })).toBe(false);
    expect(fuenteValida({ ...buena, nombre: 'x"};body{background:red' })).toBe(false);
    expect(fuenteValida({ ...buena, datos: "data:font/woff2;base64,AA);}body{x:y" })).toBe(false);
    expect(fuenteValida({ ...buena, datos: "https://malo.com/f.woff2" })).toBe(false);
  });
  it("arma el CSS solo con las válidas", () => {
    const css = cssDePropias({ fuentesPropias: [buena, { ...buena, id: "mal!" }] });
    expect(css).toContain('font-family:"posty-u-abc123"');
    expect(css).not.toContain("mal!");
  });
  it("las piezas usan la fuente propia y, si falta o es inválida, caen en Montserrat", () => {
    expect(fuentes(marca()).titulo).toContain("posty-u-abc123");
    expect(fuentes(marca({ tipografia: "u:zzzzzz" })).titulo).toContain("Montserrat");
    expect(fuentes(marca({ fuentesPropias: [{ ...buena, datos: "data:text/html;base64,AA" }] })).titulo).toContain("Montserrat");
    expect(fuentes(marca()).texto).toContain("Inter");
  });
  it("encuentra la fuente por clave y limpia el nombre del archivo", () => {
    expect(propiaDe({ fuentesPropias: [buena] }, "u:abc123")?.nombre).toBe("Mi Tipografía");
    expect(propiaDe({ fuentesPropias: [buena] }, "inter")).toBeUndefined();
    expect(nombreDeArchivo("Grido-Sans_Bold.woff2")).toBe("Grido-Sans_Bold");
    expect(nombreDeArchivo('..<x>".ttf')).toBe("x");
    expect(extensionValida("a.TTF")).toBe("ttf");
    expect(extensionValida("a.exe")).toBeNull();
  });
});
