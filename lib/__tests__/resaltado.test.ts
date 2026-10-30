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

import { FOCOS, sugerirFocos } from "@/lib/contexto-mes";

describe("focos sugeridos para el mes", () => {
  it("salen del perfil, el rubro y la época, sin repetirse y hasta 3", () => {
    const s = sugerirFocos("Estudio jurídico", ["Conseguir clientes nuevos"], 10);
    expect(s.length).toBeLessThanOrEqual(3);
    expect(new Set(s.map((x) => x.foco)).size).toBe(s.length);
    expect(s.every((x) => FOCOS.includes(x.foco) && x.motivo)).toBe(true);
    expect(s.map((x) => x.foco)).toContain("Conseguir consultas nuevas");
  });
  it("noviembre sugiere vender (Black Friday) a un comercio", () => {
    expect(sugerirFocos("Tienda de ropa", [], 10)[0].foco).toBe("Vender un producto o servicio");
  });
});
