import { describe, expect, it } from "vitest";
import { limpiar } from "@/lib/ia/generarTexto";
import { estiloMarcador, lineasDe, partirTitulo } from "@/lib/resaltado";

describe("palabra resaltada", () => {
  it("encuentra la palabra sin mirar mayúsculas ni tildes", () => {
    expect(partirTitulo("Tu mes de contenido, listo", "CONTENIDO")).toEqual(["Tu mes de ", "contenido", ", listo"]);
    expect(partirTitulo("Más rápido que nunca", "mas")).toEqual(["", "Más", " rápido que nunca"]);
  });
  it("no resalta si no hay palabra o ya no está en el título", () => {
    expect(partirTitulo("Hola Posty", undefined)).toBeNull();
    expect(partirTitulo("Hola Posty", "  ")).toBeNull();
    expect(partirTitulo("Hola Posty", "mundo")).toBeNull();
  });
  it("el marcador cuida el contraste", () => {
    // Tinta sobre amarillo: barra detrás de la palabra, el texto no cambia.
    expect(estiloMarcador({ texto: "#16181C", fondo: "#FFF7EC", acento: "#FFC857" })?.backgroundImage).toContain("#FFC857");
    // Blanco sobre amarillo no se lee: recuadro entero con texto oscuro.
    const lleno = estiloMarcador({ texto: "#FFFFFF", fondo: "#16181C", acento: "#FFC857" });
    expect(lleno?.background).toBe("#FFC857");
    expect(lleno?.color).toBe("#16181C");
    // Acento casi igual al fondo: sin marcador.
    expect(estiloMarcador({ texto: "#16181C", fondo: "#FFC857", acento: "#FFC957" })).toBeNull();
  });
  it("separa viñetas por renglón", () => {
    expect(lineasDe("uno\n  dos \n\ntres")).toEqual(["uno", "dos", "tres"]);
  });
});

describe("salida de la IA", () => {
  const base = { titulo: "Tu mes de contenido", resaltado: "contenido", bajada: "", cierre: "", texto: "", hashtags: [], puntos: [{ titulo: "Uno", texto: "a\nb", rotulo: " paso 1 " }, { titulo: "Dos", texto: " ", rotulo: "" }] };
  it("conserva el resaltado y el rótulo (solo en carrusel) y descarta lo vacío", () => {
    const c = limpiar(base, "carrusel");
    expect(c.resaltado).toBe("contenido");
    expect(c.puntos[0]).toEqual({ titulo: "Uno", texto: "a\nb", rotulo: "PASO 1" });
    expect(c.puntos[1]).toEqual({ titulo: "Dos" });
    expect(limpiar(base, "post").puntos[0]).not.toHaveProperty("rotulo");
  });
  it("descarta el resaltado si la palabra no está en el título", () => {
    expect(limpiar({ ...base, resaltado: "otra" }, "post")).not.toHaveProperty("resaltado");
  });
});

import { CONTEXTO_VACIO, describirContexto } from "@/lib/contexto-mes";

describe("contexto del mes en lista", () => {
  it("las novedades, fechas y cosas a evitar llegan a la IA separadas con punto y coma", () => {
    const t = describirContexto({ ...CONTEXTO_VACIO, novedades: "Nuevo local\nSumamos a Ana", fechas: "Cerramos del 20 al 25", evitar: "Precios\nLa mudanza" });
    expect(t).toContain("quiere contar: Nuevo local; Sumamos a Ana");
    expect(t).toContain("especiales: Cerramos del 20 al 25");
    expect(t).toContain("aparezca este mes: Precios; La mudanza");
  });
});
