import { describe, expect, it } from "vitest";
import estudiosSemilla from "@/data/estudios.json";
import type { Estudio, Pieza } from "@/lib/tipos";
import { validarDiseno, type DisenoPieza } from "../esquema";
import { disenoDe, disenoPorDefecto } from "../por-defecto";

const estudio = estudiosSemilla[0] as unknown as Estudio;

const pieza = (extra: Partial<Pieza["contenido"]> = {}): Pick<Pieza, "id" | "formato" | "contenido"> => ({
  id: "p-1",
  formato: "post",
  contenido: { titulo: "Título", bajada: "Bajada", puntos: [], cierre: "Cierre", texto: "", hashtags: [], ...extra },
});

const base = (): DisenoPieza => disenoPorDefecto(pieza(), estudio);

describe("validarDiseno", () => {
  it("acepta el diseño por defecto", () => {
    expect(validarDiseno(base()).ok).toBe(true);
  });

  it("acepta los cuatro tipos de fondo", () => {
    const fondos: DisenoPieza["fondo"][] = [
      { tipo: "clasico" },
      { tipo: "codigo", id: "ondas", params: { intensidad: 0.5, escala: 1, angulo: 45, contraste: 0.7 } },
      { tipo: "foto", src: "https://ejemplo.com/foto.jpg" },
      { tipo: "ia", src: "https://ejemplo.com/ia.webp", prompt: "textura suave", semilla: 42, fecha: "2026-10-15", modelo: "z-image-turbo" },
    ];
    for (const fondo of fondos) expect(validarDiseno({ ...base(), fondo }).ok).toBe(true);
  });

  it("acepta colores propios y rutas editadas", () => {
    const d = { ...base(), colores: { texto: "#fff", acento: "#EB654D" }, editadoAMano: ["colores.acento", "elementos.titulo.y"] };
    expect(validarDiseno(d).ok).toBe(true);
  });

  it("nunca tira, aunque el dato no sea un objeto", () => {
    for (const dato of [null, undefined, 3, "hola", [], {}]) {
      const r = validarDiseno(dato);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.length).toBeGreaterThan(0);
    }
  });

  it("rechaza otra versión", () => {
    expect(validarDiseno({ ...base(), v: 2 }).ok).toBe(false);
  });

  it("rechaza un tipo de fondo desconocido o incompleto", () => {
    expect(validarDiseno({ ...base(), fondo: { tipo: "video", src: "x" } }).ok).toBe(false);
    expect(validarDiseno({ ...base(), fondo: { tipo: "codigo", id: "ondas" } }).ok).toBe(false);
    expect(validarDiseno({ ...base(), fondo: { tipo: "ia", src: "x", prompt: "p", semilla: -1, fecha: "f", modelo: "m" } }).ok).toBe(false);
  });

  it("rechaza colores que no son hexadecimales", () => {
    for (const color of ["rojo", "#12345", "rgba(0,0,0,1)", "#GGGGGG"]) {
      expect(validarDiseno({ ...base(), colores: { texto: color } }).ok).toBe(false);
    }
  });

  it("controla los rangos", () => {
    const params = { intensidad: 0.5, escala: 1, angulo: 0, contraste: 0.5 };
    const conParams = (p: Partial<typeof params>) => ({ ...base(), fondo: { tipo: "codigo", id: "ondas", params: { ...params, ...p } } });
    expect(validarDiseno(conParams({ intensidad: 1.2 })).ok).toBe(false);
    expect(validarDiseno(conParams({ escala: 0.1 })).ok).toBe(false);
    expect(validarDiseno(conParams({ angulo: 361 })).ok).toBe(false);
    expect(validarDiseno(conParams({ contraste: Number.NaN })).ok).toBe(false);
    expect(validarDiseno(conParams({ angulo: 360 })).ok).toBe(true);

    const d = base();
    const conTitulo = (t: Partial<DisenoPieza["elementos"]["titulo"]>) => ({
      ...d,
      elementos: { ...d.elementos, titulo: { ...d.elementos.titulo, ...t } },
    });
    expect(validarDiseno(conTitulo({ x: -1 })).ok).toBe(false);
    expect(validarDiseno(conTitulo({ y: 101 })).ok).toBe(false);
    expect(validarDiseno(conTitulo({ tamano: 3 })).ok).toBe(false);
    expect(validarDiseno(conTitulo({ alineacion: "arriba" as never })).ok).toBe(false);
    expect(validarDiseno({ ...d, oscurecer: 1 }).ok).toBe(false);
  });

  it("rechaza que falte un elemento y dice dónde", () => {
    const d = base();
    const { logo: _logo, ...sinLogo } = d.elementos;
    void _logo;
    const r = validarDiseno({ ...d, elementos: sinLogo });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.join(" ")).toContain("elementos.logo");
  });

  it("rechaza rutas raras en editadoAMano", () => {
    expect(validarDiseno({ ...base(), editadoAMano: ["../fondo"] }).ok).toBe(false);
  });
});

describe("compatibilidad con las piezas viejas", () => {
  it("una pieza sin diseño produce un diseño válido", () => {
    const vieja = pieza();
    expect(vieja.contenido.diseno).toBeUndefined();
    const r = validarDiseno(disenoDe(vieja, estudio));
    expect(r.ok).toBe(true);
  });

  it("un diseño guardado inválido vuelve al de siempre sin romper", () => {
    const rota = pieza({ diseno: { v: 1, fondo: { tipo: "nada" } } as unknown as DisenoPieza });
    expect(disenoDe(rota, estudio)).toEqual(disenoPorDefecto(rota, estudio));
  });

  it("un diseño guardado válido se respeta", () => {
    const propio: DisenoPieza = { ...base(), colores: { acento: "#00AA88" }, editadoAMano: ["colores.acento"] };
    expect(disenoDe(pieza({ diseno: propio }), estudio)).toEqual(propio);
  });
});
