import { describe, expect, it, vi } from "vitest";
import { cerrarPedidoEnBase, faltaLaFuncion } from "../acceso";
import { anotarError, anotarInvalida, clasificarError, fijarAnotador, protegerRuta } from "../errores";
import { ErrorFal } from "../fal";
import { ErrorIA } from "../openrouter";
import { huella, textoDeInstrucciones, versionInstrucciones } from "../version";

describe("versionInstrucciones", () => {
  it("es estable y tiene 8 caracteres hexadecimales", () => {
    expect(versionInstrucciones()).toMatch(/^[0-9a-f]{8}$/);
    expect(versionInstrucciones()).toBe(versionInstrucciones());
    expect(huella(textoDeInstrucciones())).toBe(versionInstrucciones());
  });
  it("cambia si cambia el texto", () => {
    const t = textoDeInstrucciones();
    expect(huella(t + " ")).not.toBe(huella(t));
    expect(huella("a")).not.toBe(huella("b"));
  });
});

describe("cerrarPedidoEnBase", () => {
  const basicos = { p_id: 1, p_modelo: "m" };
  it("manda los parámetros nuevos y listo si la función existe", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    expect(await cerrarPedidoEnBase(rpc, basicos, { duracionMs: 900, idProveedor: "gen-1" })).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_duracion_ms: 900, p_id_proveedor: "gen-1" });
  });
  it("reintenta una vez con los 6 de siempre si la función nueva no existe", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: "PGRST202", message: "Could not find the function public.cerrar_pedido" } })
      .mockResolvedValueOnce({ error: null });
    expect(await cerrarPedidoEnBase(rpc, basicos, { duracionMs: 5 })).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1]).toEqual(basicos);
  });
  it("no reintenta por otros errores", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: { code: "XX000", message: "boom" } });
    expect(await cerrarPedidoEnBase(rpc, basicos, {})).toEqual({ code: "XX000", message: "boom" });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("reconoce los dos códigos y el mensaje", () => {
    expect(faltaLaFuncion({ code: "42883", message: "" })).toBe(true);
    expect(faltaLaFuncion({ message: "could not find the function x" })).toBe(true);
    expect(faltaLaFuncion({ code: "23505", message: "dup" })).toBe(false);
  });
});

describe("clasificarError", () => {
  it("separa timeout, límite, proveedor y servidor", () => {
    expect(clasificarError(new DOMException("t", "TimeoutError")).tipo).toBe("timeout");
    expect(clasificarError(new DOMException("a", "AbortError")).tipo).toBe("timeout");
    expect(clasificarError(new ErrorIA("x", 429))).toEqual({ tipo: "limite", estado: 429 });
    expect(clasificarError(new ErrorIA("x", 503))).toEqual({ tipo: "proveedor", estado: 503 });
    expect(clasificarError(new ErrorIA("cortado")).tipo).toBe("proveedor");
    expect(clasificarError(new ErrorFal("x", 500)).tipo).toBe("proveedor");
    expect(clasificarError(new TypeError("undefined is not a function")).tipo).toBe("servidor");
  });
});

describe("anotar errores", () => {
  it("llega al anotador, una sola vez por error, y marca la respuesta inválida", async () => {
    const anotar = vi.fn();
    await protegerRuta(async () => {
      fijarAnotador(anotar);
      const e = new ErrorIA("x", 429);
      anotarError(e, { ms: 120, modelo: "m" });
      anotarError(e);
      anotarInvalida(30, "m");
      return new Response("ok");
    })();
    expect(anotar.mock.calls).toEqual([
      ["limite", 429, 120, "m"],
      ["invalida", undefined, 30, "m"],
    ]);
  });
  it("una excepción del servidor se anota y se vuelve a lanzar", async () => {
    const anotar = vi.fn();
    const ruta = protegerRuta(async () => {
      fijarAnotador(anotar);
      throw new Error("se rompió");
    });
    await expect(ruta()).rejects.toThrow("se rompió");
    expect(anotar.mock.calls[0][0]).toBe("servidor");
  });
  it("no lanza si el anotador falla o no hay ninguno", async () => {
    expect(() => anotarError(new Error("sin anotador"))).not.toThrow();
    await protegerRuta(async () => {
      fijarAnotador(() => {
        throw new Error("la rpc falló");
      });
      expect(() => anotarError(new Error("x"))).not.toThrow();
      return new Response("ok");
    })();
  });
});
