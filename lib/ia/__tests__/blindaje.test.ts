import { describe, expect, it } from "vitest";
import { MENSAJE_PRUEBA, respuestaSinCupo, traducirMotivo } from "../acceso";
import { leerJSON, LIMITES } from "../cuerpo";
import { acotarJSON, acotarMemoria, estudioDeCuenta } from "../entrada";
import { pedidoDe } from "../fal";
import { armarEstudio, DATOS_VACIOS } from "@/lib/alta";

const pedido = (cuerpo: string, cabeceras: Record<string, string> = {}) =>
  new Request("http://localhost/api/x", { method: "POST", body: cuerpo, headers: cabeceras });

describe("leerJSON", () => {
  it("lee un cuerpo chico", async () => {
    const r = await leerJSON(pedido('{"a":1}'), 100);
    expect(r).toEqual({ ok: true, dato: { a: 1 } });
  });

  it("rechaza con 413 si el content-length declarado supera el tope", async () => {
    const r = await leerJSON(pedido('{"a":1}', { "content-length": "5000" }), 100);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.respuesta.status).toBe(413);
      expect(((await r.respuesta.json()) as { error: string }).error).toMatch(/demasiado grande/);
    }
  });

  it("rechaza con 413 aunque el content-length mienta o falte", async () => {
    const grande = JSON.stringify({ x: "a".repeat(500) });
    const r = await leerJSON(pedido(grande, { "content-length": "10" }), 100);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.respuesta.status).toBe(413);
    const sinLargo = await leerJSON(new Request("http://localhost/x", { method: "POST", body: grande }), 100);
    expect(sinLargo.ok).toBe(false);
    if (!sinLargo.ok) expect(sinLargo.respuesta.status).toBe(413);
  });

  it("acepta justo el tope y cuenta bytes, no caracteres", async () => {
    const justo = JSON.stringify({ t: "x".repeat(90) });
    expect((await leerJSON(pedido(justo), new TextEncoder().encode(justo).byteLength)).ok).toBe(true);
    const tildes = JSON.stringify({ t: "á".repeat(60) }); // 60 caracteres, 120 bytes
    expect((await leerJSON(pedido(tildes), 100)).ok).toBe(false);
  });

  it("responde 400 si no es JSON", async () => {
    const r = await leerJSON(pedido("esto no es json"), 100);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.respuesta.status).toBe(400);
  });

  it("los límites por ruta son los acordados", () => {
    expect(LIMITES.generar).toBe(64 * 1024);
    expect(LIMITES.ajustar).toBe(64 * 1024);
    expect(LIMITES.fotos).toBe(64 * 1024);
    expect(LIMITES.planificar).toBe(128 * 1024);
    expect(LIMITES.conversar).toBe(3.5 * 1024 * 1024);
    expect(LIMITES.medios).toBe(3.2 * 1024 * 1024);
    expect(LIMITES.fondos).toBe(8 * 1024);
  });
});

describe("pedidoDe", () => {
  const id = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
  const base = "https://queue.fal.run/fal-ai/kling-video";
  it("saca el uuid cuando las dos direcciones nombran el mismo pedido", () => {
    expect(pedidoDe({ estado: `${base}/requests/${id}/status`, resultado: `${base}/requests/${id}` })).toBe(id);
  });
  it("ignora mayúsculas", () => {
    const mayus = id.toUpperCase();
    expect(pedidoDe({ estado: `${base}/requests/${mayus}/status`, resultado: `${base}/requests/${id}` })).toBe(id);
  });
  it("rechaza si las direcciones nombran pedidos distintos", () => {
    const otro = "ffffffff-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
    expect(pedidoDe({ estado: `${base}/requests/${id}/status`, resultado: `${base}/requests/${otro}` })).toBeNull();
  });
  it("rechaza direcciones sin uuid", () => {
    expect(pedidoDe({ estado: `${base}/status`, resultado: `${base}/requests/abc` })).toBeNull();
  });
});

describe("traducirMotivo", () => {
  it("tope y ritmo son 429 con mensajes en voseo", () => {
    expect(traducirMotivo("tope")).toMatchObject({ estado: 429, error: expect.stringContaining("Llegaste al tope de pedidos de este mes") });
    expect(traducirMotivo("minuto")).toEqual({ estado: 429, error: "Vas muy rápido: esperá un minuto y probá de nuevo." });
  });
  it("suspendida, plan y prueba son 403", () => {
    expect(traducirMotivo("suspendida").estado).toBe(403);
    expect(traducirMotivo("plan").estado).toBe(403);
    expect(traducirMotivo("prueba")).toEqual({ estado: 403, error: MENSAJE_PRUEBA });
  });
  it("un motivo desconocido no deja pasar: 503", () => {
    expect(traducirMotivo(undefined).estado).toBe(503);
    expect(traducirMotivo("raro").estado).toBe(503);
  });
});

describe("respuestaSinCupo", () => {
  const imparable = { plan: "avanzado" as const, estado: "activa" as const, perfil: null };
  it("plan Constante: 403 del plan Imparable", async () => {
    const r = respuestaSinCupo({ ...imparable, plan: "inicial" }, "video", { tope: 0, usados: 0 });
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error: string }).error).toMatch(/Imparable/);
  });
  it("cuenta en prueba: 403 con el aviso de prueba", async () => {
    const r = respuestaSinCupo({ ...imparable, estado: "prueba" }, "fondo", { tope: 0, usados: 0 });
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error: string }).error).toBe(MENSAJE_PRUEBA);
  });
  it("Multimarcas sin reel: 403", async () => {
    const r = respuestaSinCupo({ ...imparable, perfil: { marcasContratadas: 3 } }, "video", { tope: 0, usados: 0 });
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error: string }).error).toMatch(/reel mensual/);
  });
  it("tope lleno: 429", () => {
    expect(respuestaSinCupo(imparable, "video", { tope: 2, usados: 2 }).status).toBe(429);
  });
});

describe("entrada acotada", () => {
  it("la memoria se recorta a 80 ítems con largos acotados y descarta lo que no es recuerdo", () => {
    const larga = Array.from({ length: 200 }, (_, i) => ({ tema: "t".repeat(900), titulo: `T${i}`, formato: "post", fecha: "2026-10-01" }));
    const r = acotarMemoria([...larga, null, "x", 3]);
    expect(r).toHaveLength(80);
    expect(r[0].tema).toHaveLength(200);
    expect(acotarMemoria("no es lista")).toEqual([]);
  });
  it("acotarJSON recorta textos, listas y profundidad pero deja intacto un perfil normal", () => {
    const normal = { nombre: "Cambel", areas: ["a", "b"], voz: { trato: "vos", palabrasSi: ["x"] } };
    expect(acotarJSON(normal)).toEqual(normal);
    const enorme = acotarJSON({ notas: "n".repeat(10_000), lista: Array.from({ length: 500 }, () => "x") });
    expect(enorme.notas).toHaveLength(3000);
    expect(enorme.lista).toHaveLength(60);
  });
  it("estudioDeCuenta acepta el perfil que arma el alta y le saca el logo", () => {
    const { id, slug, plan, estado, ...perfil } = armarEstudio({ ...DATOS_VACIOS, plan: "avanzado", nombre: "Marca de prueba", rubro: "Estudio jurídico" }, "marca-de-prueba");
    void id; void slug; void estado;
    const e = estudioDeCuenta({ id: "marca-de-prueba", plan, perfil });
    expect(e).not.toBeNull();
    expect(e?.nombre).toBe("Marca de prueba");
    expect(e?.logo).toEqual({ tipo: "simbolo", simbolo: "monograma" });
    expect(e?.id).toBe("marca-de-prueba");
  });
  it("estudioDeCuenta devuelve null si el perfil guardado no tiene la forma esperada", () => {
    expect(estudioDeCuenta({ id: "x", plan: "inicial", perfil: { nombre: "solo nombre" } })).toBeNull();
    expect(estudioDeCuenta({ id: "x", plan: "inicial", perfil: null })).toBeNull();
  });
});
