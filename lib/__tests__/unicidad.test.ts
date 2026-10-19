import { describe, expect, it } from "vitest";
import estudios from "@/data/estudios.json";
import { propuestaBase } from "@/lib/propuesta";
import { recortarTitulo, historiaDerivada, type Hueco } from "@/lib/planificador";
import { describirMemoria, FORMATO_DE_PIEZA } from "@/lib/ia/perfil";
import { OFICIO } from "@/lib/ia/generarTexto";
import { acotarMemoria } from "@/lib/ia/entrada";
import { memoriaDe, type Recuerdo } from "@/lib/memoria";
import type { Estudio, Pieza } from "@/lib/tipos";

const base = estudios[0] as unknown as Estudio;
const cafe: Estudio = {
  ...base,
  nombre: "Café Norte",
  rubro: "Gastronomía",
  areas: ["Café de filtro", "Pastelería"],
  diferenciales: ["Tostamos cada semana", "Pastelería de la casa"],
  temasPermitidos: ["Cómo elegir un café", "Métodos de preparación"],
};
const huecos = (n: number): Hueco[] => Array.from({ length: n }, (_, i) => ({ fecha: `2026-11-${String(i + 2).padStart(2, "0")}`, formato: "post" }));
const pieza = (tema: string, fecha: string, extra: Partial<Pieza["contenido"]> = {}): Pieza =>
  ({ id: tema + fecha, estudioId: "x", formato: "post", area: "a", tema, fecha, estado: "publicada", contenido: { titulo: `T ${tema}`, bajada: "baja", puntos: [{ titulo: "p1" }], cierre: "", texto: "", hashtags: [], ...extra } }) as unknown as Pieza;

describe("propuestaBase", () => {
  it("no da la vuelta a la lista de temas: completa con área × diferencial", () => {
    const ideas = propuestaBase(cafe, [], huecos(8), undefined);
    const temas = ideas.map((i) => i.tema.toLowerCase());
    expect(new Set(temas).size).toBe(temas.length);
    expect(temas.some((t) => t.includes("café de filtro · tostamos cada semana"))).toBe(true);
  });

  it("saca los temas publicados en los últimos 60 días", () => {
    const ideas = propuestaBase(cafe, [pieza("Cómo elegir un café", "2026-10-20")], huecos(3), undefined);
    expect(ideas.map((i) => i.tema)).not.toContain("Cómo elegir un café");
    expect(ideas.map((i) => i.tema)).toContain("Métodos de preparación");
  });
});

describe("memoria y prompts", () => {
  it("memoriaDe guarda el ángulo (bajada y títulos de puntos) y entrada lo acota", () => {
    const m = memoriaDe([pieza("A", "2026-11-03")]);
    expect(m[0].angulo).toContain("baja");
    expect(acotarMemoria([{ ...m[0], angulo: "x".repeat(500) }])[0].angulo).toHaveLength(200);
  });

  it("describirMemoria separa lo del mes de lo anterior y limita a 40", () => {
    const r = (i: number, fecha: string): Recuerdo => ({ tema: `tema ${i}`, titulo: `titulo ${i}`, formato: "post", fecha, angulo: `ang ${i}` });
    const memoria = [r(0, "2026-11-02"), ...Array.from({ length: 60 }, (_, i) => r(i + 1, "2026-09-10"))];
    const texto = describirMemoria(memoria, "2026-11");
    expect(texto).toContain("Ya escrito para este mes");
    expect(texto).toContain("Piezas anteriores (solo títulos)");
    expect(texto.split("\n").filter((l) => l.includes("2026-09-10"))).toHaveLength(40);
    expect(texto.indexOf("ang 0")).toBeGreaterThan(-1);
  });

  it("OFICIO exige ancla y FORMATO_DE_PIEZA ya no invita a las preguntas frecuentes", () => {
    expect(OFICIO).toContain("ANCLA");
    expect(OFICIO).not.toContain("Podés volver sobre un tema");
    expect(FORMATO_DE_PIEZA).not.toContain("preguntas frecuentes");
  });
});

describe("historias", () => {
  it("el título recortado no termina en preposición", () => {
    expect(recortarTitulo("Preguntas frecuentes sobre el divorcio", 26)).toBe("Preguntas frecuentes");
    const h = historiaDerivada(cafe, pieza("Tema", "2026-11-03", { puntos: [{ titulo: "Preguntas frecuentes sobre la molienda" }, { titulo: "b" }, { titulo: "c" }] }), 0, true);
    expect(h.contenido.titulo).not.toMatch(/\b(sobre|de|la|el)$/i);
  });
});
