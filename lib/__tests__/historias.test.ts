import { describe, expect, it } from "vitest";
import { planDeHistorias, type BaseHistoria } from "@/lib/propuesta";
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
