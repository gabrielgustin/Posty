import { describe, expect, it } from "vitest";
import { avisos, bloqueos, categoriasDe, hayBloqueo, revisar, revisarTexto, type Categoria } from "@/lib/cumplimiento";
import { RUBROS_POR_TIPO, tipoDeRubro } from "@/lib/rubros";
import { RUBROS, type Contenido } from "@/lib/tipos";

const categorias = (texto: string, rubro?: string) => revisarTexto(texto, rubro).map((a) => a.categoria);
const niveles = (texto: string, rubro?: string) => [...new Set(revisarTexto(texto, rubro).map((a) => a.nivel))];

describe("tipos de negocio", () => {
  it("los 31 rubros caen en un tipo propio (ninguno queda en el genérico)", () => {
    for (const r of RUBROS) expect(tipoDeRubro(r).id, r).not.toBe("generico");
    const todos = Object.values(RUBROS_POR_TIPO).flat();
    expect(todos).toHaveLength(RUBROS.length);
    expect(new Set(todos)).toEqual(new Set(RUBROS));
  });
  it("acepta el rubro en minúsculas y sin tildes", () => {
    expect(tipoDeRubro("estudio juridico").id).toBe("profesional");
    expect(tipoDeRubro("estudio jurídico").id).toBe("profesional");
  });
});

describe("comercio y gastronomía (no regulados): solo avisan", () => {
  it("«oferta imperdible» y «no te lo pierdas» avisan, no bloquean", () => {
    for (const rubro of ["Comercio y tiendas", "Moda e indumentaria", "Gastronomía"]) {
      const a = revisarTexto("Oferta imperdible, no te lo pierdas", rubro);
      expect(a.length, rubro).toBeGreaterThan(0);
      expect(niveles("Oferta imperdible, no te lo pierdas", rubro)).toEqual(["avisa"]);
      expect(hayBloqueo(a)).toBe(false);
    }
  });
  it("«imperdible» como adjetivo de un producto no alerta", () => {
    expect(revisarTexto("El básico imperdible de tu placard", "Comercio y tiendas")).toEqual([]);
  });
  it("«100% algodón» y características del producto no dan falso positivo", () => {
    for (const t of ["Remera 100% algodón peinado", "Café de especialidad con 100% granos de origen único", "Garantía de 6 meses en todos los productos"]) {
      expect(revisarTexto(t, "Comercio y tiendas"), t).toEqual([]);
      expect(revisarTexto(t, "Gastronomía"), t).toEqual([]);
    }
  });
  it("testimonios y comparaciones son habituales y no alertan", () => {
    expect(revisarTexto("Una clienta nos contó que le dura años", "Comercio y tiendas")).toEqual([]);
    expect(revisarTexto("El mejor café de Nueva Córdoba", "Gastronomía")).toEqual([]);
  });
  it("«¡Últimos talles! No te lo pierdas» avisa", () => {
    expect(categorias("¡Últimos talles! No te lo pierdas", "Moda e indumentaria")).toContain("sensacionalismo");
  });
});

describe("belleza y estética", () => {
  it("«antes y después» bloquea", () => {
    const a = revisarTexto("Mirá el antes y después de nuestras clientas", "Belleza y estética");
    expect(a.some((x) => x.categoria === "antesydespues" && x.nivel === "bloquea")).toBe(true);
    expect(categorias("Antes/Después de la limpieza", "Belleza y estética")).toContain("antesydespues");
  });
  it("las promesas de resultado bloquean", () => {
    expect(hayBloqueo(revisarTexto("Resultados garantizados desde la primera sesión", "Belleza y estética"))).toBe(true);
    expect(hayBloqueo(revisarTexto("Depilación definitiva en seis sesiones", "Belleza y estética"))).toBe(true);
    expect(hayBloqueo(revisarTexto("Un tratamiento que rejuvenece la piel", "Belleza y estética"))).toBe(true);
  });
  it("un texto neutro no alerta", () => {
    expect(revisarTexto("Te contamos cómo es la primera sesión", "Belleza y estética")).toEqual([]);
  });
});

describe("fitness y deporte", () => {
  it("bloquea las promesas de peso, de esfuerzo y de cura", () => {
    expect(hayBloqueo(revisarTexto("Bajá 5 kilos en 30 días, garantizado", "Fitness y deporte"))).toBe(true);
    expect(hayBloqueo(revisarTexto("Quemá grasa sin esfuerzo con este circuito", "Fitness y deporte"))).toBe(true);
    const cura = revisarTexto("Este ejercicio cura el dolor de espalda", "Fitness y deporte");
    expect(cura.some((a) => a.categoria === "salud" && a.nivel === "bloquea")).toBe(true);
  });
  it("un texto neutro no alerta", () => {
    expect(revisarTexto("Entrená tres veces por semana y mejorá tu fuerza", "Fitness y deporte")).toEqual([]);
    expect(revisarTexto("Los ejercicios de fuerza ayudan a prevenir lesiones", "Fitness y deporte")).toEqual([]);
  });
  it("educación comparte tipo pero solo avisa", () => {
    expect(hayBloqueo(revisarTexto("Aprobá tu examen, resultado garantizado!!", "Educación"))).toBe(false);
  });
});

describe("salud, finanzas y servicios", () => {
  it("salud bloquea las curas y las promesas", () => {
    expect(hayBloqueo(revisarTexto("Esta terapia cura la ansiedad", "Psicología y terapias"))).toBe(true);
    expect(hayBloqueo(revisarTexto("Resultados garantizados", "Odontología"))).toBe(true);
  });
  it("finanzas bloquea la rentabilidad asegurada y avisa las frases de venta de inmobiliaria", () => {
    expect(hayBloqueo(revisarTexto("Rentabilidad asegurada todos los meses", "Seguros y finanzas"))).toBe(true);
    const i = revisarTexto("Oportunidad única, no te lo pierdas", "Inmobiliaria");
    expect(i.length).toBeGreaterThan(0);
    expect(hayBloqueo(i)).toBe(false);
    expect(hayBloqueo(revisarTexto("Oportunidad única, no te lo pierdas", "Seguros y finanzas"))).toBe(true);
  });
  it("servicios y oficios solo avisan", () => {
    const a = revisarTexto("Resultado garantizado en tu instalación", "Hogar y servicios técnicos");
    expect(a.length).toBeGreaterThan(0);
    expect(hayBloqueo(a)).toBe(false);
  });
});

describe("sin rubro: chequeo genérico", () => {
  it("no aplica las reglas de los regulados", () => {
    expect(revisarTexto("Garantizamos tu resultado, el mejor estudio, un cliente nos dijo")).toEqual([]);
    expect(revisarTexto("Garantizamos tu resultado", "Rubro inventado")).toEqual([]);
    expect(categoriasDe(undefined)).toEqual(["sensacionalismo"]);
  });
  it("solo avisa del lenguaje de presión", () => {
    const a = revisarTexto("Última oportunidad!!");
    expect(a.length).toBeGreaterThan(0);
    expect(hayBloqueo(a)).toBe(false);
  });
});

describe("rubros jurídico y contable: igual que antes", () => {
  const cat = (t: string, r: string): Categoria[] => revisarTexto(t, r).map((a) => a.categoria);
  it("jurídico", () => {
    expect(cat("Garantizamos su indemnización", "Estudio jurídico")).toContain("promesa");
    expect(cat("El mejor estudio de Córdoba", "Estudio jurídico")).toContain("comparacion");
    expect(cat("Tenés 100% de chances de ganar", "Estudio jurídico")).toContain("promesa");
    expect(cat("Un cliente nos contó el caso", "Estudio jurídico")).toContain("testimonio");
    expect(cat("Lo que ningún abogado te cuenta", "Estudio jurídico")).toContain("sensacionalismo");
    expect(cat("Esto es imperdible", "Estudio jurídico")).toContain("sensacionalismo");
    expect(cat("A diferencia de otros abogados, nosotros sí", "Estudio jurídico")).toContain("comparacion");
    expect(revisarTexto("Cada situación se evalúa en particular", "Estudio jurídico")).toEqual([]);
    expect(niveles("Garantizamos su indemnización", "Estudio jurídico")).toEqual(["bloquea"]);
  });
  it("contable", () => {
    expect(cat("Garantizamos que no va a pagar impuestos", "Estudio contable")).toContain("promesa");
    expect(cat("Ahorre impuestos sin riesgo", "Estudio contable")).toContain("promesa");
    expect(cat("A diferencia de otros estudios, nosotros sí le explicamos", "Estudio contable")).toContain("comparacion");
    expect(revisarTexto("Le explicamos cómo recategorizarse en el monotributo", "Estudio contable")).toEqual([]);
  });
  it("las expresiones de abogados no se usan en otros rubros", () => {
    expect(cat("A diferencia de otros abogados", "Seguros y finanzas")).toContain("comparacion");
    expect(cat("Mejor que otros abogados", "Gastronomía")).toEqual([]);
  });
});

describe("revisar() sobre una pieza", () => {
  const pieza = (titulo: string, texto: string): Contenido => ({ titulo, bajada: "", puntos: [{ titulo: "Uno" }], cierre: "", texto, hashtags: [] });
  it("separa lo que bloquea de lo que avisa", () => {
    const a = revisar(pieza("Oferta imperdible", "Bajá 5 kilos garantizado"), "Fitness y deporte");
    expect(bloqueos(a).length).toBeGreaterThan(0);
    const b = revisar(pieza("Oferta imperdible", "Texto normal"), "Comercio y tiendas");
    expect(bloqueos(b)).toEqual([]);
    expect(avisos(b).length).toBe(1);
  });
});
