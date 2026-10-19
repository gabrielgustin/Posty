import { describe, expect, it } from "vitest";
import { armarEstudio, DATOS_VACIOS } from "@/lib/alta";
import { revisar } from "@/lib/cumplimiento";
import { contenidoDeEjemplo } from "@/lib/ia/ejemplos";
import { perfilDe } from "@/lib/ia/tipos";
import { areaPorTurno, areaSugerida } from "@/lib/piezas";
import { historiaDerivada, recortarTitulo } from "@/lib/planificador";
import { reglasDe } from "@/lib/ia/perfil";
import { promptDeFondo } from "@/lib/ia/fondo-ia";
import type { Contenido } from "@/lib/tipos";

const marca = (rubro: string, extra: Partial<ReturnType<typeof armarEstudio>> = {}) => ({
  ...armarEstudio({ ...DATOS_VACIOS, plan: "avanzado", nombre: "Marca de prueba", rubro }, "marca-de-prueba"),
  ...extra,
});

describe("alta: objetivos y temas según el rubro", () => {
  it("un café no nace con objetivos jurídicos", () => {
    const e = marca("Gastronomía");
    expect(e.objetivos).not.toContain("Generar consultas");
    expect(e.temasPermitidos.join(" ")).not.toMatch(/consultarnos/);
    expect(e.temasPermitidos.length).toBeGreaterThanOrEqual(5);
  });
  it("el estudio jurídico conserva el objetivo de siempre", () => {
    expect(marca("Estudio jurídico").objetivos).toContain("Generar consultas");
  });
});

describe("historias derivadas", () => {
  const base = {
    tema: "El básico que no puede faltar en tu placard de invierno",
    contenido: {
      titulo: "El básico que no puede faltar en tu placard",
      bajada: "Cómo combinarlo todo el año",
      puntos: [{ titulo: "Elegí un color neutro y combinable todo el año" }],
      cierre: "Mirá más en el perfil",
      texto: "",
      hashtags: ["#Moda"],
    } satisfies Contenido,
  };
  it("la invitación habla de comprar en una tienda y de consultar en un estudio", () => {
    const tienda = historiaDerivada(marca("Moda e indumentaria"), base, 1, false);
    const estudio = historiaDerivada(marca("Estudio jurídico"), base, 1, false);
    expect(tienda.tema).toMatch(/^Para comprar/);
    expect(estudio.tema).toMatch(/^Consultas/);
    expect(tienda.contenido.puntos.map((p) => p.titulo).join(" ")).not.toMatch(/situación/);
  });
  it("los títulos de historia entran en 32 caracteres, sin cortar palabras", () => {
    for (const tipo of [0, 1, 2, 3, 4, 5]) {
      const h = historiaDerivada(marca("Moda e indumentaria"), base, tipo, true);
      expect(h.contenido.titulo.length).toBeLessThanOrEqual(32);
      expect(h.contenido.bajada.length).toBeLessThanOrEqual(70);
      for (const p of h.contenido.puntos) expect(p.titulo.length).toBeLessThanOrEqual(32);
    }
  });
  it("el aviso no repite siempre el mismo título", () => {
    const e = marca("Moda e indumentaria");
    const titulos = new Set(["a", "b", "c", "d", "e", "f"].map((t, i) => historiaDerivada(e, { ...base, tema: `Tema ${t}` }, 1 + 3 * i, true).contenido.titulo));
    expect(titulos.size).toBeGreaterThan(1);
  });
  it("una publicación sin puntos igual da historias con puntos", () => {
    const h = historiaDerivada(marca("Gastronomía"), { ...base, contenido: { ...base.contenido, puntos: [] } }, 0, true);
    expect(h.contenido.puntos.length).toBe(3);
  });
  it("recortarTitulo no corta palabras ni deja puntuación colgada", () => {
    expect(recortarTitulo("Tres cosas que tenés que saber antes de comprar tu primera bici")).toBe("Tres cosas que tenés que saber");
    expect(recortarTitulo("Corto")).toBe("Corto");
  });
});

describe("áreas", () => {
  const areas = ["Desayunos y meriendas", "Almuerzos", "Delivery", "Eventos"];
  it("usa el vocabulario del rubro", () => {
    expect(areaSugerida("Nuestro nuevo menú del mediodía", areas, "Gastronomía")).toBe("Almuerzos");
    expect(areaSugerida("Cómo pedir por delivery", areas, "Gastronomía")).toBe("Delivery");
  });
  it("no aplica el vocabulario jurídico a otro rubro", () => {
    expect(areaSugerida("Tu contrato de alquiler", ["Contratos y alquileres"], "Gastronomía")).toBe("Contratos y alquileres"); // coincide por nombre, no por pista jurídica
    expect(areaSugerida("Divorcio", ["Familia"], "Gastronomía")).toBeNull();
    expect(areaSugerida("Divorcio", ["Derecho de familia"], "Estudio jurídico")).toBe("Derecho de familia");
  });
  it("reparte las áreas en orden cuando nada coincide", () => {
    expect([0, 1, 2, 3, 4].map((n) => areaPorTurno(areas, n))).toEqual([areas[0], areas[1], areas[2], areas[3], areas[0]]);
    expect(areaPorTurno([], 3)).toBe("");
  });
});

describe("textos de ejemplo sin IA", () => {
  const solicitud = (rubro: string, tema: string, formato: "post" | "carrusel" | "historia" = "post") => {
    const e = marca(rubro, { areas: ["Depilación láser", "Facial"], diferenciales: ["Equipos de última generación"], hashtagsFijos: ["#LumiLáser"] });
    return { estudio: perfilDe(e), tema, formato, area: "Depilación láser" };
  };
  it("un centro de estética no recibe el banco jurídico", () => {
    const r = contenidoDeEjemplo(solicitud("Belleza y estética", "Te despidieron. ¿Y ahora?"));
    const todo = JSON.stringify(r.contenido).toLowerCase();
    expect(r.origen).toBe("generico");
    expect(todo).not.toMatch(/abogad|legal|asesoramiento|comprobantes|trámite/);
    expect(todo).toContain("depilación láser");
  });
  it("un estudio jurídico sigue usando el banco", () => {
    const r = contenidoDeEjemplo(solicitud("Estudio jurídico", "Indemnización por despido"));
    expect(r.origen).toBe("ejemplo");
  });
  it("cumple los largos: posts sin texto en los puntos y entre 4 y 6 etiquetas", () => {
    const r = contenidoDeEjemplo(solicitud("Belleza y estética", "Cuidados después de la depilación"));
    for (const p of r.contenido.puntos) expect(p.texto).toBeUndefined();
    expect(r.contenido.hashtags.length).toBeGreaterThanOrEqual(4);
    expect(r.contenido.hashtags.length).toBeLessThanOrEqual(6);
    expect(r.contenido.hashtags).toContain("#LumiLáser");
    expect(r.contenido.titulo.length).toBeLessThanOrEqual(60);
  });
  it("el texto genérico pasa el chequeo del rubro", () => {
    for (const rubro of ["Belleza y estética", "Fitness y deporte", "Gastronomía", "Comercio y tiendas", "Estudio contable"]) {
      const r = contenidoDeEjemplo(solicitud(rubro, "Una novedad del mes"));
      expect(revisar(r.contenido, rubro), rubro).toEqual([]);
    }
  });
});

describe("reglas e instrucciones para la IA", () => {
  it("en un rubro no regulado las reglas son recomendaciones", () => {
    expect(reglasDe("Comercio y tiendas")).toMatch(/recomendación/);
    expect(reglasDe("Estudio jurídico")).not.toMatch(/recomendación/);
    expect(reglasDe("Fitness y deporte")).toMatch(/kilos/);
  });
  it("el fondo con IA toma el ambiente del rubro", () => {
    const cafe = promptDeFondo({ rubro: "Gastronomía", colores: [] }, "post", "");
    expect(cafe).toMatch(/madera, vajilla/);
    expect(cafe).not.toMatch(/profesional/);
    expect(cafe.length).toBeLessThan(900);
  });
});
