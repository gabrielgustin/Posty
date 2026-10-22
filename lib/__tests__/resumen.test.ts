import { describe, expect, it } from "vitest";
import { armarResumen, AREA_DESTACADAS, lunesDe, sumarDias } from "@/lib/resumen";
import type { Estado, Formato, Pieza } from "@/lib/tipos";

const pieza = (id: string, fecha: string, formato: Formato, estado: Estado = "pendiente", area = "Cómo funciona", hora = "18:30"): Pieza => ({
  id,
  estudioId: "posty",
  formato,
  area,
  tema: id,
  fecha,
  hora,
  estado,
  version: 1,
  actualizada: "2026-10-21T00:00:00Z",
  contenido: { titulo: id, bajada: "", puntos: [], cierre: "", texto: "", hashtags: [] },
});

describe("fechas de la semana", () => {
  it("el lunes de cualquier día, incluido el domingo", () => {
    expect(lunesDe("2026-10-22")).toBe("2026-10-19"); // jueves
    expect(lunesDe("2026-10-26")).toBe("2026-10-26"); // lunes
    expect(lunesDe("2026-11-01")).toBe("2026-10-26"); // domingo
  });
  it("suma días cruzando de mes", () => expect(sumarDias("2026-10-30", 3)).toBe("2026-11-02"));
});

describe("resumen del plan", () => {
  const piezas = [
    pieza("hola", "2026-10-21", "carrusel", "publicada", "Lanzamiento"),
    pieza("dest", "2026-10-21", "historia", "publicada", AREA_DESTACADAS),
    pieza("vieja", "2026-10-14", "post", "descartada"),
    pieza("como", "2026-10-23", "carrusel"),
    pieza("story", "2026-10-23", "historia", "pendiente", "Cómo funciona", "11:00"),
    pieza("reel", "2026-10-29", "reel"),
    pieza("nov", "2026-11-02", "post", "aprobada", "Consejos de redes"),
  ];
  const r = armarResumen(piezas, "2026-10-22");

  it("deja afuera las descartadas y separa las destacadas", () => {
    expect(r.total).toBe(5);
    expect(r.destacadas.map((p) => p.id)).toEqual(["dest"]);
    expect(r.desde).toBe("2026-10-21");
    expect(r.hasta).toBe("2026-11-02");
  });
  it("cuenta por formato, publicadas y temas (el más usado primero)", () => {
    expect(r.porFormato).toEqual({ post: 1, carrusel: 2, historia: 1, reel: 1 });
    expect(r.publicadas).toBe(1);
    expect(r.temas[0]).toEqual({ area: "Cómo funciona", cantidad: 3 });
  });
  it("agrupa por semana de lunes a domingo, en orden de fecha y hora", () => {
    expect(r.semanas.map((s) => s.lunes)).toEqual(["2026-10-19", "2026-10-26", "2026-11-02"]);
    expect(r.semanas[0].piezas.map((p) => p.id)).toEqual(["hola", "story", "como"]);
  });
  it("la grilla del perfil muestra solo el feed, la más nueva primero", () => {
    expect(r.grilla.map((p) => p.id)).toEqual(["nov", "reel", "como", "hola"]);
  });
  it("la próxima es la primera sin publicar desde hoy", () => {
    expect(r.proxima?.id).toBe("story");
    expect(armarResumen([], "2026-10-22").proxima).toBeNull();
  });
});
