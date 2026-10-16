import { describe, expect, it } from "vitest";
import { mensajeDeSistema, MIN_CARACTERES_CACHE, usoDe } from "../openrouter";
import { sistema } from "../generarTexto";

describe("mensaje de sistema con caché", () => {
  it("marca el bloque estable largo con cache_control y deja lo variable aparte", () => {
    const m = mensajeDeSistema({ estable: "a".repeat(MIN_CARACTERES_CACHE), variable: "memoria" });
    expect(m.content).toEqual([
      { type: "text", text: "a".repeat(MIN_CARACTERES_CACHE), cache_control: { type: "ephemeral" } },
      { type: "text", text: "memoria" },
    ]);
  });

  it("no marca bloques cortos: van como texto simple", () => {
    expect(mensajeDeSistema({ estable: "corto", variable: "memoria" }).content).toBe("corto\n\nmemoria");
    expect(mensajeDeSistema("hola").content).toBe("hola");
  });

  it("el sistema de una pieza pone lo estable primero y la memoria fuera de la parte cacheada", () => {
    const s = sistema({
      estudio: { nombre: "X", rubro: "abogados", voz: { trato: "vos", formalidad: 3, calidez: 3, tecnicismo: 3, extension: 3, emojis: "nunca", palabrasSi: [], palabrasNo: [], frases: [], llamado: "" }, aclaracion: "", areas: [], diferenciales: [], publico: {}, objetivos: [], pilares: [], temasPermitidos: [], temasProhibidos: [], hashtagsFijos: [], contacto: {}, referencias: [] },
      tema: "t", formato: "post", area: "a", memoria: [{ tema: "Divorcio", titulo: "T", formato: "post", fecha: "2026-10-01" }],
    } as never);
    expect(s.estable).toContain("Perfil de la marca");
    expect(s.estable).not.toContain("Divorcio");
    expect(s.variable).toContain("Divorcio");
  });

  it("estima el costo con precios de caché cuando no hay costo informado", () => {
    const uso = usoDe({ prompt_tokens: 1_000_000, completion_tokens: 0, prompt_tokens_details: { cached_tokens: 800_000, cache_write_tokens: 100_000 } });
    expect(uso.tokensCache).toBe(800_000);
    expect(uso.costoUsd).toBeCloseTo(0.1 * 0.1 + 0.8 * 0.01 + 0.1 * 0.125, 6);
  });
});
