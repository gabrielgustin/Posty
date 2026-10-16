import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aprobada, costoFondo, EsquemaRevision, promptDeFondo, TAMANOS } from "../fondo-ia";
import { pedirJSON } from "../openrouter";
import { z } from "zod";

const marca = { rubro: "estudio jurídico", colores: ["#1d3557", "#e63946"] };

describe("promptDeFondo", () => {
  it("siempre pide sin texto y no tiene saltos", () => {
    const p = promptDeFondo(marca, "post", "algo\ncon saltos\r\ny \"comillas\" {llaves}");
    expect(p).toContain("Sin texto");
    expect(p).not.toMatch(/[\n\r"{}]/);
  });
  it("acota la descripción a 300 caracteres", () => {
    const p = promptDeFondo(marca, "historia", "a".repeat(5000));
    expect(p.length).toBeLessThan(900);
    expect(p).toContain("Sin texto");
  });
  it("funciona sin marca ni descripción", () => {
    expect(promptDeFondo({ rubro: "", colores: [] }, "reel", "")).toContain("Sin texto");
  });
});

describe("TAMANOS", () => {
  it("cada formato entra en 1 MP y es múltiplo de 16", () => {
    for (const t of Object.values(TAMANOS)) {
      expect(t.ancho * t.alto).toBeLessThanOrEqual(1_000_000);
      expect(t.ancho % 16).toBe(0);
      expect(t.alto % 16).toBe(0);
    }
    expect(costoFondo(1000, 1000)).toBeCloseTo(0.005);
  });
});

describe("revisión", () => {
  const ok = { apto: true, texto: false, marcas: false, caras: false, contrasteParaTexto: true, tono: "claro", motivo: "ok" } as const;
  it("valida el esquema", () => {
    expect(EsquemaRevision.safeParse(ok).success).toBe(true);
    expect(EsquemaRevision.safeParse({ ...ok, tono: "rojo" }).success).toBe(false);
  });
  it("rechaza si hay texto, marcas, caras o centro cargado aunque diga apto", () => {
    expect(aprobada(ok)).toBe(true);
    expect(aprobada({ ...ok, texto: true })).toBe(false);
    expect(aprobada({ ...ok, marcas: true })).toBe(false);
    expect(aprobada({ ...ok, caras: true })).toBe(false);
    expect(aprobada({ ...ok, contrasteParaTexto: false })).toBe(false);
  });
});

describe("lector de flujo de openrouter", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("toma el uso del último trozo aunque no tenga salto de línea", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "x");
    const trozos = [
      'data: {"choices":[{"delta":{"content":"{\\"a\\":"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"1}"},"finish_reason":"stop"}]}\n\n',
      'data: {"choices":[],"usage":{"prompt_tokens":10,"completion_tokens":5,"cost":0.002}}',
    ];
    const cuerpo = new ReadableStream({
      start(c) {
        const e = new TextEncoder();
        trozos.forEach((t) => c.enqueue(e.encode(t)));
        c.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(cuerpo, { status: 200 })));
    const r = await pedirJSON({
      sistema: "s",
      mensajes: [{ role: "user", content: "hola" }],
      esquema: z.object({ a: z.number() }),
      nombre: "x",
      alAvanzar: () => {},
    });
    expect(r.dato).toEqual({ a: 1 });
    expect(r.uso.costoUsd).toBeCloseTo(0.002);
    expect(r.uso.tokensSalida).toBe(5);
  });
});

describe("pedirJSON con intentos", () => {
  const rota = () => new Response(JSON.stringify({ choices: [{ message: { content: "{roto" }, finish_reason: "stop" }] }), { status: 200 });
  const pedido = (intentos?: number) =>
    pedirJSON({ sistema: "s", mensajes: [{ role: "user", content: "hola" }], esquema: z.object({ a: z.number() }), nombre: "x", intentos });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  beforeEach(() => vi.stubEnv("OPENROUTER_API_KEY", "x"));

  it("por defecto reintenta una vez", async () => {
    const f = vi.fn(async () => rota());
    vi.stubGlobal("fetch", f);
    expect((await pedido()).dato).toBeNull();
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("con intentos = 1 pide una sola vez", async () => {
    const f = vi.fn(async () => rota());
    vi.stubGlobal("fetch", f);
    expect((await pedido(1)).dato).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });
});
