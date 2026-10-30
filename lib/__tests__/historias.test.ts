import { describe, expect, it } from "vitest";
import { escenasDe, guionDe, laminasDe, quedanFondosIA } from "@/lib/piezas";
import { historiaDelPlan, planDeHistorias, type BaseHistoria, type HistoriaPlan } from "@/lib/propuesta";
import type { Estudio, Pieza } from "@/lib/tipos";
import type { Hueco } from "@/lib/planificador";

const historias = (...fechas: string[]): Hueco[] => fechas.map((fecha) => ({ fecha, formato: "historia" }));

describe("planDeHistorias", () => {
  it("una publicación no repite el tipo de historia (caso Divorcio 26 y 30)", () => {
    const bases: BaseHistoria[] = [{ id: "a", tema: "Divorcio", fecha: "2026-10-28" }];
    const plan = planDeHistorias(historias("2026-10-26", "2026-10-30", "2026-10-31"), bases);
    const tipos = plan.map((h) => h.tipo);
    expect(new Set(tipos).size).toBe(tipos.length);
  });

  it("tres historias antes de salir la publicación no repiten dato rápido", () => {
    const bases: BaseHistoria[] = [
      { id: "a", tema: "Divorcio", fecha: "2026-10-31" },
      { id: "b", tema: "Alimentos", fecha: "2026-11-01" },
    ];
    const plan = planDeHistorias(historias("2026-10-26", "2026-10-28", "2026-10-30"), bases);
    for (const base of bases) {
      const tipos = plan.filter((h) => h.base.id === base.id).map((h) => h.tipo);
      expect(new Set(tipos).size).toBe(tipos.length);
    }
  });

  it("si hay más historias que tipos, las reparte entre publicaciones de la semana", () => {
    const bases: BaseHistoria[] = [
      { id: "a", tema: "Divorcio", fecha: "2026-10-27" },
      { id: "b", tema: "Alimentos", fecha: "2026-10-29" },
    ];
    const plan = planDeHistorias(historias("2026-10-26", "2026-10-28", "2026-10-30", "2026-10-31", "2026-11-01"), bases);
    for (const base of bases) {
      const tipos = plan.filter((h) => h.base.id === base.id).map((h) => h.tipo);
      expect(new Set(tipos).size).toBe(tipos.length);
    }
    expect(plan.filter((h) => h.base.id === "b").length).toBeGreaterThan(0);
  });
});

describe("historia con encuesta", () => {
  const estudio = { voz: { trato: "vos", llamado: "Escribinos" }, rubro: "Estudio jurídico", aclaracion: "" } as unknown as Estudio;
  const base = {
    tema: "Divorcio",
    area: "Familia",
    contenido: { titulo: "Divorcio", bajada: "", puntos: [{ titulo: "Mutuo acuerdo" }, { titulo: "Unilateral" }], cierre: "", texto: "", hashtags: [] },
  };
  const plan: HistoriaPlan = { id: "h1", fecha: "2026-10-30", base: { id: "a", tema: "Divorcio", fecha: "2026-10-28" }, tipo: "encuesta", puedeAvisar: true };

  it("arma la pregunta con las opciones de la publicación y la instrucción del sticker", () => {
    const h = historiaDelPlan(estudio, base, plan, [])!;
    expect(h.contenido.sticker).toEqual({ tipo: "encuesta", opciones: ["Mutuo acuerdo", "Unilateral"] });
    expect(h.contenido.texto).toContain("Agregá el sticker de Encuesta");
    const pieza = { formato: "historia", contenido: h.contenido } as Pick<Pieza, "formato" | "contenido">;
    expect(escenasDe(pieza)).toEqual([{ tipo: "encuesta" }]);
    expect(laminasDe(pieza)).toBe(1);
    expect(guionDe(pieza)[0]).toContain("Mutuo acuerdo / Unilateral");
  });
  it("entra en la rotación del mes", () => {
    const bases: BaseHistoria[] = [{ id: "a", tema: "Divorcio", fecha: "2026-10-20" }];
    const tipos = planDeHistorias(historias("2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29"), bases).map((h) => h.tipo);
    expect(tipos).toContain("encuesta");
  });
});

describe("fondos con IA automáticos", () => {
  const pieza = (id: string, fecha: string, ia = false) =>
    ({ id, fecha, contenido: ia ? { diseno: { fondo: { tipo: "ia" } } } : {} }) as unknown as Pick<Pieza, "id" | "fecha" | "contenido">;
  it("cuenta las que ya tienen y las pedidas, sin contarlas dos veces y solo del mes", () => {
    const piezas = [pieza("a", "2026-11-02", true), pieza("b", "2026-11-05"), pieza("c", "2026-11-09"), pieza("z", "2026-10-30", true)];
    expect(quedanFondosIA(piezas, new Set(["b"]), "2026-11", 3)).toBe(true);
    expect(quedanFondosIA(piezas, new Set(["b", "c"]), "2026-11", 3)).toBe(false);
    expect(quedanFondosIA([pieza("a", "2026-11-02", true)], new Set(["a"]), "2026-11", 2)).toBe(true);
  });
});
