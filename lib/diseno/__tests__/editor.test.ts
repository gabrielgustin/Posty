import { describe, expect, it } from "vitest";
import { FACTOR_MEDICION } from "@/lib/fondos/diseno";
import { MARCAS, rasterizar } from "@/lib/fondos/__tests__/paletas";
import { lienzoDe, svgDeFondo } from "@/lib/fondos/registro";
import type { Contenido, Pieza } from "@/lib/tipos";
import {
  aplicarEdicion,
  coloresDePaleta,
  crearBorrador,
  esLaOriginal,
  legibilidad,
  mismoBorrador,
  op,
  opsAlineacion,
  opsZona,
  paraGuardar,
  volverALaOriginal,
  type Borrador,
} from "../editor";
import { luminanciaRelativa } from "../contraste";
import { validarDiseno } from "../esquema";
import { crearHistorial, deshacer, puedeDeshacer, puedeRehacer, registrar, rehacer } from "../historial";
import { disenoPorDefecto } from "../por-defecto";
import { zonaActual, zonaLibre } from "../zonas";

function lumRango(hex: string) {
  const l = luminanciaRelativa(hex);
  return { min: l, max: l };
}

const estudio = MARCAS[0];
const contenido: Contenido = {
  titulo: "Qué hacer si te despiden",
  bajada: "Tres pasos para cuidar tus derechos",
  puntos: [{ titulo: "Pedí el telegrama" }, { titulo: "Guardá tus recibos", texto: "Todos" }],
  cierre: "Escribinos",
  texto: "",
  hashtags: [],
};
const pieza: Pick<Pieza, "id" | "formato" | "contenido"> & { area: string } = { id: "p-1", formato: "post", area: "Laboral", contenido };
const borrador = (): Borrador => crearBorrador(pieza, disenoPorDefecto(pieza, estudio));
const ctx = { estudio, formato: "post" as const };

const aplicar = (b: Borrador, ...ops: ReturnType<typeof op>[]) => {
  const r = aplicarEdicion(b, ops, ctx);
  if (!r.ok) throw new Error(r.motivo);
  return r.borrador;
};

describe("historial", () => {
  it("deshace y rehace en orden", () => {
    let h = crearHistorial("a");
    h = registrar(h, "b");
    h = registrar(h, "c");
    expect(h.presente).toBe("c");
    h = deshacer(h);
    expect(h.presente).toBe("b");
    h = deshacer(h);
    expect(h.presente).toBe("a");
    expect(puedeDeshacer(h)).toBe(false);
    expect(deshacer(h)).toBe(h);
    h = rehacer(h);
    h = rehacer(h);
    expect(h.presente).toBe("c");
    expect(puedeRehacer(h)).toBe(false);
  });

  it("un cambio nuevo descarta lo que se podía rehacer", () => {
    let h = registrar(registrar(crearHistorial(1), 2), 3);
    h = deshacer(h);
    h = registrar(h, 9);
    expect(puedeRehacer(h)).toBe(false);
    expect(deshacer(h).presente).toBe(2);
  });

  it("une los cambios seguidos con la misma clave en un solo paso", () => {
    let h = crearHistorial("");
    for (const t of ["h", "ho", "hol", "hola"]) h = registrar(h, t, "titulo");
    expect(h.pasado).toHaveLength(1);
    expect(deshacer(h).presente).toBe("");
    // Otra clave, o un cambio sin clave, abre un paso nuevo.
    h = registrar(h, "hola!", "bajada");
    expect(h.pasado).toHaveLength(2);
    h = registrar(registrar(h, "x"), "y");
    expect(h.pasado).toHaveLength(4);
    // Después de deshacer no se une con lo anterior.
    h = registrar(deshacer(h), "z", "bajada");
    expect(h.pasado).toHaveLength(4);
  });

  it("ignora un estado idéntico y acota la memoria", () => {
    const h = crearHistorial({ a: 1 });
    expect(registrar(h, h.presente)).toBe(h);
    let g = crearHistorial(0);
    for (let i = 1; i <= 300; i++) g = registrar(g, i);
    expect(g.pasado.length).toBeLessThanOrEqual(100);
  });
});

describe("aplicarEdicion", () => {
  it("cambia textos con los mismos patches y deja un diseño válido", () => {
    const b = aplicar(borrador(), op("titulo", "Despido: qué hacer"), op("area", "Trabajo"), op("puntos.0.titulo", "Pedí el telegrama de despido"));
    expect(b.contenido.titulo).toBe("Despido: qué hacer");
    expect(b.area).toBe("Trabajo");
    expect(b.contenido.puntos[0].titulo).toBe("Pedí el telegrama de despido");
    expect(validarDiseno(b.contenido.diseno).ok).toBe(true);
  });

  it("rechaza textos vacíos y etiquetas pasadas de largo sin cambiar nada", () => {
    const b = borrador();
    expect(aplicarEdicion(b, [op("titulo", "  ")], ctx).ok).toBe(false);
    expect(aplicarEdicion(b, [op("area", "")], ctx).ok).toBe(false);
    expect(aplicarEdicion(b, [op("area", "x".repeat(41))], ctx).ok).toBe(false);
    expect(b).toEqual(borrador());
  });

  it("alineación y zona dejan la portada libre, acotan el tamaño y marcan lo editado a mano", () => {
    let b = aplicar(borrador(), ...opsAlineacion("centro"));
    expect(b.contenido.diseno.elementos.titulo.alineacion).toBe("centro");
    expect(b.contenido.diseno.disposicion).toBe("plantilla");
    expect(zonaActual(b.contenido.diseno, false)).toBe("abajo");
    b = aplicar(b, ...opsZona("arriba"));
    expect(b.contenido.diseno.disposicion).toBe("libre");
    expect(zonaLibre(b.contenido.diseno)).toBe("arriba");
    b = aplicar(b, ...opsZona("centro"));
    expect(zonaLibre(b.contenido.diseno)).toBe("centro");
    b = aplicar(b, op("elementos.titulo.tamano", 9));
    expect(b.contenido.diseno.elementos.titulo.tamano).toBe(2);
    expect(b.contenido.diseno.editadoAMano).toEqual(expect.arrayContaining(["elementos.titulo.alineacion", "elementos.titulo.y", "elementos.titulo.tamano"]));
    expect(validarDiseno(b.contenido.diseno).ok).toBe(true);
  });

  it("muestra u oculta elementos y el @usuario", () => {
    const b = aplicar(borrador(), op("elementos.logo.visible", false), op("usuarioVisible", false));
    expect(b.contenido.diseno.elementos.logo.visible).toBe(false);
    expect(b.contenido.diseno.usuarioVisible).toBe(false);
    expect(validarDiseno(b.contenido.diseno).ok).toBe(true);
  });

  it("acepta un color de la paleta que se lee y rechaza el que no", () => {
    const b = borrador();
    const fondo = estudio.colores[b.contenido.diseno.fondo.tipo === "clasico" ? (b.contenido.diseno.fondo.variante ?? "primario") : "primario"];
    const paleta = coloresDePaleta(estudio);
    const lee = paleta.find((c) => legibilidad(c.hex, "texto", lumRango(fondo), 0).ok);
    const noLee = paleta.find((c) => !legibilidad(c.hex, "texto", lumRango(fondo), 0).ok);
    expect(lee).toBeTruthy();
    expect(noLee).toBeTruthy();
    const ok = aplicarEdicion(b, [op("colores.texto", lee!.hex)], ctx);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.borrador.contenido.diseno.colores.texto).toBe(lee!.hex.toUpperCase());
    const mal = aplicarEdicion(b, [op("colores.texto", noLee!.hex)], ctx);
    expect(mal.ok).toBe(false);
    if (!mal.ok) expect(mal.motivo).toMatch(/no se lee/);
    // Un color que no es de la paleta tampoco pasa el esquema.
    expect(aplicarEdicion(b, [op("colores.texto", "rojo")], ctx).ok).toBe(false);
  });

  it("con un fondo de código mide los píxeles; sin medir no deja elegir colores", () => {
    const base = borrador();
    const fondo = { tipo: "codigo" as const, id: "aurora", variante: "primario" as const, params: { intensidad: 0.5, escala: 1, angulo: 0, contraste: 0.5 } };
    const b: Borrador = { ...base, contenido: { ...base.contenido, diseno: { ...base.contenido.diseno, fondo } } };
    expect(validarDiseno(b.contenido.diseno).ok).toBe(true);
    expect(aplicarEdicion(b, [op("colores.texto", "#FFFFFF")], ctx).ok).toBe(false);
    const lienzo = lienzoDe("post");
    const svg = svgDeFondo(fondo, estudio, lienzo, "medir");
    expect(svg).toBeTruthy();
    const pixeles = rasterizar(svg!, Math.round(lienzo.ancho * FACTOR_MEDICION));
    const r = aplicarEdicion(b, [op("elementos.titulo.tamano", 1.2)], { ...ctx, pixeles });
    expect(r.ok).toBe(true);
  });

  it("bajar el oscurecido no deja un texto ilegible", () => {
    const base = borrador();
    const b: Borrador = { ...base, contenido: { ...base.contenido, diseno: { ...base.contenido.diseno, oscurecer: 0.9 } } };
    // Fondo clásico claro con texto claro y capa: si al bajar la capa deja de leerse, se rechaza; si no, pasa.
    const r = aplicarEdicion(b, [op("oscurecer", 0)], ctx);
    if (!r.ok) expect(r.motivo).toMatch(/oscurecido/);
    else expect(r.borrador.contenido.diseno.oscurecer).toBe(0);
  });
});


describe("volver a la original", () => {
  it("restaura textos y diseño de cuando se abrió, y se puede deshacer", () => {
    const inicial = borrador();
    const b = aplicar(inicial, op("titulo", "Otro título"), op("area", "Otra"), ...opsZona("arriba"), op("usuarioVisible", false), op("elementos.titulo.tamano", 1.3));
    expect(esLaOriginal(b, inicial)).toBe(false);
    const vuelta = volverALaOriginal(b, inicial);
    expect(vuelta.area).toBe("Laboral");
    expect(vuelta.contenido.titulo).toBe(contenido.titulo);
    expect(vuelta.contenido.diseno.disposicion).toBe("plantilla");
    expect(vuelta.contenido.diseno.elementos).toEqual(inicial.contenido.diseno.elementos);
    expect(vuelta.contenido.diseno.usuarioVisible).toBeUndefined();
    expect(vuelta.contenido.diseno.editadoAMano).toEqual([]);
    expect(validarDiseno(vuelta.contenido.diseno).ok).toBe(true);
    expect(esLaOriginal(vuelta, inicial)).toBe(true);
    // El historial lo registra como un paso más.
    let h = registrar(registrar(crearHistorial(inicial), b), vuelta);
    h = deshacer(h);
    expect(mismoBorrador(h.presente, b)).toBe(true);
  });

  it("guarda la original en el diseño y la usa en la próxima sesión", () => {
    const inicial = borrador();
    const editado = aplicar(inicial, op("titulo", "Cambiado"), op("elementos.bajada.visible", false));
    const guardado = paraGuardar(editado, inicial);
    expect(guardado.contenido.diseno.original?.titulo).toBe(contenido.titulo);
    expect(validarDiseno(guardado.contenido.diseno).ok).toBe(true);
    // Segunda sesión: se abre con lo guardado, se edita más y se guarda; la original sigue siendo la primera.
    const sesion2 = crearBorrador({ area: guardado.area, contenido: guardado.contenido }, guardado.contenido.diseno);
    const mas = aplicar(sesion2, op("titulo", "Cambiado otra vez"));
    expect(paraGuardar(mas, sesion2).contenido.diseno.original?.titulo).toBe(contenido.titulo);
    const vuelta = volverALaOriginal(mas, sesion2);
    expect(vuelta.contenido.titulo).toBe(contenido.titulo);
    expect(vuelta.contenido.diseno.elementos.bajada.visible).toBe(true);
    // El patch del chat conserva la original.
    expect(validarDiseno(mas.contenido.diseno).ok && mas.contenido.diseno.original).toBeTruthy();
  });
});
