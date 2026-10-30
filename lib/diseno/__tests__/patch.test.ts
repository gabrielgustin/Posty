import { describe, expect, it } from "vitest";
import { MINIMO } from "@/lib/diseno/contraste";
import { peorContraste, rangoDeLuz, zonaDeTexto } from "@/lib/fondos/contraste";
import { FACTOR_MEDICION } from "@/lib/fondos/diseno";
import { fondoPorId, lienzoDe, svgDeFondo } from "@/lib/fondos/registro";
import { MARCAS, rasterizar } from "@/lib/fondos/__tests__/paletas";
import { interpretar, entradaDe, type PedidoAjuste } from "@/lib/ia/ajustar";
import { paleta } from "@/lib/marca";
import type { Contenido, Pieza } from "@/lib/tipos";
import { validarDiseno, type DisenoPieza } from "../esquema";
import { aplicarPatch, type Operacion } from "../patch";
import { disenoPorDefecto } from "../por-defecto";

const estudio = MARCAS[0];
const contenido: Contenido = {
  titulo: "Qué hacer si te despiden",
  bajada: "Tres pasos para cuidar tus derechos",
  puntos: [{ titulo: "Pedí el telegrama" }, { titulo: "Guardá tus recibos" }, { titulo: "Consultá antes de firmar" }],
  cierre: "Escribinos",
  texto: "Primer párrafo.\n\nSegundo párrafo.",
  hashtags: ["#laboral", "#derechos"],
};
const pieza: Pick<Pieza, "id" | "formato" | "contenido"> = { id: "p-1", formato: "post", contenido };
const entrada = () => ({ contenido: structuredClone(contenido), diseno: disenoPorDefecto(pieza, estudio) });
const medir = (svg: string) => rasterizar(svg, Math.round(1080 * FACTOR_MEDICION));
const ctx = { estudio, formato: "post" as const, medir };
const op = (ruta: string, valor: Operacion["valor"], explicito = true): Operacion => ({ ruta, valor, explicito });
const aplicar = (ops: Operacion[], e = entrada()) => aplicarPatch(e, { operaciones: ops }, ctx);

describe("aplicarPatch: rutas", () => {
  it("cambia textos, puntos y hashtags sin tocar lo demás", () => {
    const r = aplicar([op("titulo", "Despido: qué hacer"), op("puntos.1.titulo", "Juntá tus recibos"), op("hashtags", ["trabajo", "#ley"])]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.contenido.titulo).toBe("Despido: qué hacer");
    expect(r.contenido.puntos[1].titulo).toBe("Juntá tus recibos");
    expect(r.contenido.puntos[0]).toEqual(contenido.puntos[0]);
    expect(r.contenido.hashtags).toEqual(["#trabajo", "#ley"]);
    expect(r.contenido.bajada).toBe(contenido.bajada);
    expect(validarDiseno(r.contenido.diseno).ok).toBe(true);
  });

  it("cambia tamaño, alineación y visibilidad de la portada", () => {
    const r = aplicar([op("elementos.titulo.tamano", 1.3), op("elementos.logo.alineacion", "derecha"), op("elementos.bajada.visible", false)]);
    expect(r.ok && r.diseno.elementos.titulo.tamano).toBe(1.3);
    expect(r.ok && r.diseno.elementos.logo.alineacion).toBe("derecha");
    expect(r.ok && r.diseno.elementos.bajada.visible).toBe(false);
    expect(r.ok && r.diseno.disposicion).toBe("plantilla");
  });

  it("rechaza rutas prohibidas y no cambia nada", () => {
    for (const ruta of ["v", "editadoAMano", "disposicion", "fondo.tipo", "fondo.src", "video", "estado", "puntos.9.titulo", "elementos.firma.tamano", "colores.fondo", "__proto__.x"]) {
      const e = entrada();
      const antes = structuredClone(e);
      const r = aplicar([op("titulo", "Nuevo"), op(ruta, "x")], e);
      expect(r.ok, ruta).toBe(false);
      expect(e).toEqual(antes);
    }
  });

  it("no deja poner una foto nueva por chat, solo quitarla", () => {
    expect(aplicar([op("imagen", "https://otra.com/foto.jpg")]).ok).toBe(false);
    const conFoto = { contenido: { ...contenido, imagen: "https://x/f.jpg" }, diseno: disenoPorDefecto({ ...pieza, contenido: { ...contenido, imagen: "https://x/f.jpg" } }, estudio) };
    const r = aplicar([op("imagen", null)], conFoto);
    expect(r.ok && r.contenido.imagen).toBeUndefined();
    expect(r.ok && r.diseno.fondo.tipo).toBe("clasico");
  });

  it("imagen: null también quita un fondo creado con IA y vuelve al clásico", () => {
    const src = "https://x/fondo-ia.png";
    const c = { ...contenido, imagen: src };
    const diseno = { ...disenoPorDefecto({ ...pieza, contenido: c }, estudio), fondo: { tipo: "ia" as const, src, prompt: "p", semilla: 7, fecha: "2026-10-16", modelo: "z-image-turbo" } };
    const r = aplicar([op("imagen", null)], { contenido: c, diseno });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.contenido.imagen).toBeUndefined();
    expect(r.diseno.fondo.tipo).toBe("clasico");
  });

  it("con foto propia, cambiar el fondo exige quitar la foto", () => {
    const c = { ...contenido, imagen: "https://x/f.jpg" };
    const conFoto = { contenido: c, diseno: disenoPorDefecto({ ...pieza, contenido: c }, estudio) };
    expect(aplicar([op("fondo.id", "aurora")], conFoto).ok).toBe(false);
    const r = aplicar([op("imagen", null), op("fondo.id", "aurora")], conFoto);
    expect(r.ok && r.diseno.fondo).toMatchObject({ tipo: "codigo", id: "aurora" });
  });

  it("rechaza tipos equivocados", () => {
    expect(aplicar([op("titulo", 3)]).ok).toBe(false);
    expect(aplicar([op("titulo", "  ")]).ok).toBe(false);
    expect(aplicar([op("elementos.titulo.visible", "no")]).ok).toBe(false);
    expect(aplicar([op("elementos.titulo.alineacion", "arriba")]).ok).toBe(false);
    expect(aplicar([op("colores.texto", "rojo")]).ok).toBe(false);
    expect(aplicar([op("puntos", [{ titulo: "Uno", texto: "" }])]).ok).toBe(false);
  });

  it("patch vacío: válido y sin cambios", () => {
    const r = aplicar([]);
    expect(r.ok && r.cambio).toBe(false);
    expect(r.ok && r.contenido.titulo).toBe(contenido.titulo);
  });

  it("un patch mal formado no cambia el documento", () => {
    for (const malo of [null, {}, { operaciones: "x" }, { operaciones: [{ ruta: "titulo" }] }, { operaciones: [{ ruta: "titulo", valor: "a", explicito: "si" }] }]) {
      const e = entrada();
      const antes = structuredClone(e);
      expect(aplicarPatch(e, malo, ctx).ok).toBe(false);
      expect(e).toEqual(antes);
    }
  });
});

describe("aplicarPatch: rangos y fondos", () => {
  it("acota tamaños y parámetros a su rango", () => {
    const r = aplicar([op("elementos.titulo.tamano", 9), op("fondo.id", "aurora"), op("fondo.params.intensidad", 7), op("oscurecer", 2)]);
    expect(r.ok).toBe(true);
    if (!r.ok || r.diseno.fondo.tipo !== "codigo") return;
    expect(r.diseno.elementos.titulo.tamano).toBe(2);
    expect(r.diseno.fondo.params.intensidad).toBe(fondoPorId("aurora")!.params.intensidad.max);
    expect(r.diseno.oscurecer).toBeLessThanOrEqual(0.9);
    expect(r.avisos.length).toBeGreaterThan(0);
  });

  it("rechaza ids de fondo inexistentes y parámetros sin fondo de la biblioteca", () => {
    expect(aplicar([op("fondo.id", "no-existe")]).ok).toBe(false);
    expect(aplicar([op("fondo.params.escala", 1)]).ok).toBe(false);
    expect(aplicar([op("fondo.variante", "violeta")]).ok).toBe(false);
  });

  it("vuelve al fondo clásico", () => {
    const conCodigo = aplicar([op("fondo.id", "marmol")]);
    expect(conCodigo.ok).toBe(true);
    if (!conCodigo.ok) return;
    const r = aplicar([op("fondo.id", "clasico")], { contenido: conCodigo.contenido, diseno: conCodigo.diseno });
    expect(r.ok && r.diseno.fondo.tipo).toBe("clasico");
    expect(r.ok && r.diseno.colores).toEqual({});
  });
});

describe("aplicarPatch: editado a mano", () => {
  const editada = (): { contenido: Contenido; diseno: DisenoPieza } => {
    const e = entrada();
    e.diseno.elementos.titulo.tamano = 1.4;
    e.diseno.editadoAMano = ["elementos.titulo", "fondo"];
    return e;
  };

  it("no toca lo editado a mano si el pedido no lo nombra", () => {
    const r = aplicar([op("elementos.titulo.tamano", 0.8, false), op("fondo.id", "aurora", false), op("bajada", "Nueva bajada", false)], editada());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.diseno.elementos.titulo.tamano).toBe(1.4);
    expect(r.diseno.fondo.tipo).toBe("clasico");
    expect(r.contenido.bajada).toBe("Nueva bajada");
    expect(r.omitidas.map((o) => o.ruta)).toEqual(["elementos.titulo.tamano", "fondo.id"]);
  });

  it("sí lo toca si el pedido lo nombra explícitamente", () => {
    const r = aplicar([op("elementos.titulo.tamano", 0.8, true)], editada());
    expect(r.ok && r.diseno.elementos.titulo.tamano).toBe(0.8);
  });
});

describe("aplicarPatch: contraste después del cambio", () => {
  it("al cambiar el fondo, el texto queda legible sobre el fondo medido", () => {
    for (const marca of MARCAS)
      for (const id of ["aurora", "conico-brillo", "bloques-color", "marmol", "grano"]) {
        const e = { contenido: structuredClone(contenido), diseno: disenoPorDefecto(pieza, marca) };
        const r = aplicarPatch(e, { operaciones: [op("fondo.id", id)] }, { ...ctx, estudio: marca });
        expect(r.ok).toBe(true);
        if (!r.ok || r.diseno.fondo.tipo !== "codigo") continue;
        const svg = svgDeFondo(r.diseno.fondo, marca, lienzoDe("post"), "t")!;
        const conCapa = r.diseno.oscurecer ? svg.replace("</svg>", `<rect width="100%" height="100%" fill="#000" fill-opacity="${r.diseno.oscurecer}"/></svg>`) : svg;
        const px = medir(conCapa);
        const rango = rangoDeLuz(px.datos, px.ancho, px.alto, zonaDeTexto("post"));
        const p = paleta(marca, r.diseno.fondo.variante ?? "primario");
        expect(peorContraste(r.diseno.colores.texto ?? p.texto, rango), `${marca.id} ${id}`).toBeGreaterThanOrEqual(MINIMO.normal - 0.05);
      }
  });

  it("un color pedido que no se lee se descarta con un aviso", () => {
    // Fondo primario oscuro (#072740) y texto azul muy oscuro: no se lee.
    const r = aplicar([op("fondo.variante", "primario"), op("colores.texto", "#0A1A30")]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.diseno.colores.texto).toBeUndefined();
    expect(r.avisos.join(" ")).toMatch(/no se lee/);
    expect(r.aplicadas).toEqual(["fondo.variante"]);
  });

  it("un color pedido que se lee se respeta", () => {
    const r = aplicar([op("fondo.variante", "primario"), op("colores.acento", "#FFD166")]);
    expect(r.ok && r.diseno.colores.acento).toBe("#FFD166");
  });
});

describe("respuesta del modelo", () => {
  const pedido: PedidoAjuste = {
    estudio: { ...estudio } as PedidoAjuste["estudio"],
    pieza: { id: "p-1", formato: "post", area: "Laboral", tema: "Despido", contenido },
    pedido: "poné el título más grande",
  };
  const base = { mensaje: "Listo", fondos: [], descripcionFondo: "" };

  it("una respuesta con ruta inválida devuelve errores (para reintentar) y no cambia nada", () => {
    const e = entradaDe(pedido.pieza, estudio);
    const antes = structuredClone(e);
    const r = interpretar(pedido, e, { ...base, tipo: "patch", operaciones: [op("fondo.src", "x")] });
    expect(r.errores.length).toBeGreaterThan(0);
    expect(r.respuesta.tipo).toBe("error");
    expect(e).toEqual(antes);
  });

  it("un pedido de fondo con IA ofrece crearlo y deja los de la biblioteca como alternativa", () => {
    const r = interpretar(pedido, entradaDe(pedido.pieza, estudio), {
      ...base,
      tipo: "fondoIA",
      operaciones: [],
      fondos: ["aurora", "inventado"],
      descripcionFondo: "un juzgado al amanecer",
    });
    expect(r.respuesta.tipo).toBe("fondoIA");
    if (r.respuesta.tipo !== "fondoIA") return;
    expect(r.respuesta.descripcion).toBe("un juzgado al amanecer");
    expect(r.respuesta.fondos[0]).toBe("aurora");
    expect(r.respuesta.fondos).not.toContain("inventado");
    expect(r.respuesta.fondos.length).toBe(3);
  });

  it("sin descripción del modelo, usa el pedido de la persona (acotado a 300)", () => {
    const largo = { ...pedido, pedido: "x".repeat(500) };
    const r = interpretar(largo, entradaDe(largo.pieza, estudio), { ...base, tipo: "fondoIA", operaciones: [], fondos: [], descripcionFondo: "" });
    expect(r.respuesta.tipo === "fondoIA" && r.respuesta.descripcion.length).toBe(300);
  });

  it("una pieza vieja sin diseño parte del diseño por defecto", () => {
    expect(entradaDe(pedido.pieza, estudio).diseno).toEqual(disenoPorDefecto(pedido.pieza, estudio));
  });
});

describe("logo suelto", () => {
  const entrada = () => {
    const contenido = { titulo: "Hola", bajada: "", puntos: [], cierre: "", texto: "", hashtags: [] } as never;
    return { contenido, diseno: disenoPorDefecto({ id: "p1", formato: "post", contenido } as never, estudio as never) };
  };
  it("mover el logo con x e y lo deja suelto y no toca la disposición de los textos", () => {
    const r = aplicarPatch(entrada(), { operaciones: [{ ruta: "elementos.logo.x", valor: 100, explicito: true }, { ruta: "elementos.logo.y", valor: 0, explicito: true }] }, { estudio: estudio as never, formato: "post" });
    expect(r.ok && r.diseno.logoLibre).toBe(true);
    expect(r.ok && r.diseno.elementos.logo).toMatchObject({ x: 100, y: 0 });
    expect(r.ok && r.diseno.disposicion).toBe("plantilla");
  });
  it("alinearlo lo devuelve a su lugar de siempre", () => {
    const suelto = aplicarPatch(entrada(), { operaciones: [{ ruta: "elementos.logo.x", valor: 50, explicito: true }, { ruta: "elementos.logo.y", valor: 50, explicito: true }] }, { estudio: estudio as never, formato: "post" });
    if (!suelto.ok) throw new Error("no aplicó");
    const vuelto = aplicarPatch({ contenido: suelto.contenido, diseno: suelto.diseno }, { operaciones: [{ ruta: "elementos.logo.alineacion", valor: "centro", explicito: true }] }, { estudio: estudio as never, formato: "post" });
    expect(vuelto.ok && vuelto.diseno.logoLibre).toBe(false);
  });
});
