import { describe, expect, it } from "vitest";
import { fuentes } from "@/lib/marca";
import { archivoGoogleValido, googleDe, googleDeClave, nombreGoogleValido, reescribirCss, urlCssGoogle } from "@/lib/fuentes-google";
import type { Estudio } from "@/lib/tipos";

const css = `/* cyrillic */
@font-face {
  font-family: 'Playfair Display';
  src: url(https://fonts.gstatic.com/s/playfair/v37/cirilico.woff2) format('woff2');
}
/* latin */
@font-face {
  font-family: 'Playfair Display';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/playfairdisplay/v37/nuQ_algo-Z.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}
/* latin-ext */
@font-face {
  font-family: 'Playfair Display';
  src: url(https://malo.example.com/x.woff2) format('woff2');
}
/* latin */
@font-face {
  font-family: 'Playfair Display';
  src: url(https://fonts.gstatic.com/s/otra/v1/ok.woff2) format('woff2'), url(https://x.com/y.woff2) format('woff2');
}`;

describe("Google Fonts", () => {
  it("valida el nombre con lista blanca", () => {
    for (const ok of ["Playfair Display", "Roboto", "Open Sans", "Bebas Neue", "Big Shoulders Display"]) expect(nombreGoogleValido(ok)).toBe(true);
    for (const mal of ['x"};body{', "a/b", "a%20b", "url(x)", "", "a  b", " a", "x".repeat(41), "x;y", "é"]) expect(nombreGoogleValido(mal)).toBe(false);
    expect(urlCssGoogle("Playfair Display")).toBe("https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&display=swap");
  });
  it("del CSS deja solo bloques latinos con archivos de gstatic, reescritos a nuestro servidor", () => {
    const r = reescribirCss(css);
    expect(r).toContain("/api/fuentes?archivo=s/playfairdisplay/v37/nuQ_algo-Z.woff2");
    expect(r).not.toContain("gstatic");
    expect(r).not.toContain("malo.example.com");
    expect(r).not.toContain("cirilico");
    expect(r).not.toContain("x.com");
    expect(r).not.toContain("otra"); // dos direcciones: se descarta
  });
  it("acepta solo archivos con la forma de gstatic", () => {
    expect(archivoGoogleValido("s/playfairdisplay/v37/nuQ_algo-Z.woff2")).toBe(true);
    for (const mal of ["../etc/passwd", "s/a/v1/../x.woff2", "//evil.com/x.woff2", "s/a/v1/x.woff2?x=1", "https://fonts.gstatic.com/s/a/v1/x.woff2"]) expect(archivoGoogleValido(mal)).toBe(false);
  });
  it("las piezas usan la de Google si es de la marca; si no, caen en Montserrat", () => {
    const m = (extra: Partial<Estudio>) => ({ tipografia: "g:Playfair Display", tipografiaTexto: "inter", tipografiasGoogle: ["Playfair Display"], ...extra }) as unknown as Estudio;
    expect(fuentes(m({})).titulo).toContain('"Playfair Display"');
    expect(fuentes(m({ tipografiasGoogle: [] })).titulo).toContain("Montserrat");
    expect(fuentes(m({ tipografia: 'g:x"};body{', tipografiasGoogle: ['x"};body{'] })).titulo).toContain("Montserrat");
    expect(googleDeClave({ tipografiasGoogle: ["Roboto"] }, "g:Roboto")).toBe("Roboto");
    expect(googleDe({ tipografiasGoogle: ["Roboto", "Roboto", "mal;", "A", "B", "C", "D"] })).toEqual(["Roboto", "A", "B", "C"]);
  });
});
