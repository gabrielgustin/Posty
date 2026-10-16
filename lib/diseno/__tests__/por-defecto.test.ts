import { describe, expect, it } from "vitest";
import estudiosSemilla from "@/data/estudios.json";
import { variantePorId } from "@/lib/marca";
import type { Estudio, Formato, Pieza } from "@/lib/tipos";
import { validarDiseno } from "../esquema";
import { disenoPorDefecto } from "../por-defecto";

const estudios = estudiosSemilla as unknown as Estudio[];
const estudio = estudios[0];

const pieza = (id: string, formato: Formato, imagen?: string): Pick<Pieza, "id" | "formato" | "contenido"> => ({
  id,
  formato,
  contenido: {
    titulo: "Qué hacer si te despiden",
    bajada: "Tres pasos para cuidar tus derechos",
    puntos: [{ titulo: "Pedí el telegrama" }, { titulo: "Guardá tus recibos" }],
    cierre: "Consultanos",
    texto: "",
    hashtags: [],
    ...(imagen ? { imagen } : {}),
  },
});

const FORMATOS: Formato[] = ["post", "carrusel", "historia", "reel"];

describe("disenoPorDefecto", () => {
  it("es válido para todos los formatos y estudios de ejemplo", () => {
    for (const e of estudios)
      for (const formato of FORMATOS) {
        const r = validarDiseno(disenoPorDefecto(pieza("abc", formato), e));
        expect(r.ok, `${e.id} ${formato}`).toBe(true);
      }
  });

  it("no pisa colores ni posiciones: las plantillas se ven igual", () => {
    const d = disenoPorDefecto(pieza("abc", "post"), estudio);
    expect(d.colores).toEqual({});
    expect(d.oscurecer).toBe(0);
    expect(d.disposicion).toBe("plantilla");
    expect(d.editadoAMano).toEqual([]);
    for (const el of Object.values(d.elementos)) {
      expect(el.tamano).toBe(1);
      expect(el.alineacion).toBe("izquierda");
    }
  });

  it("el post rota el fondo de la marca según su id, como variantePorId", () => {
    for (const id of ["a", "b", "c", "pieza-123"]) {
      expect(disenoPorDefecto(pieza(id, "post"), estudio).fondo).toEqual({ tipo: "clasico", variante: variantePorId(id) });
    }
  });

  it("la portada del carrusel, la historia y el reel usan el primario", () => {
    for (const formato of ["carrusel", "historia", "reel"] as const) {
      expect(disenoPorDefecto(pieza("a", formato), estudio).fondo).toEqual({ tipo: "clasico", variante: "primario" });
    }
  });

  it("con foto propia el fondo es la foto", () => {
    const d = disenoPorDefecto(pieza("a", "carrusel", "https://ejemplo.com/f.jpg"), estudio);
    expect(d.fondo).toEqual({ tipo: "foto", src: "https://ejemplo.com/f.jpg" });
  });

  it("muestra en la portada solo lo que la plantilla muestra", () => {
    const post = disenoPorDefecto(pieza("a", "post"), estudio).elementos;
    expect(Object.values(post).every((el) => el.visible)).toBe(true);
    for (const formato of ["carrusel", "historia", "reel"] as const) {
      const el = disenoPorDefecto(pieza("a", formato), estudio).elementos;
      expect([el.titulo, el.bajada, el.area, el.logo].every((x) => x.visible)).toBe(true);
      expect(el.puntos.visible).toBe(false);
      expect(el.cierre.visible).toBe(false);
    }
  });

  it("las posiciones respetan el orden de arriba hacia abajo de la plantilla", () => {
    for (const formato of FORMATOS) {
      const el = disenoPorDefecto(pieza("a", formato), estudio).elementos;
      const ys = [el.logo, el.area, el.titulo, el.bajada, el.puntos, el.cierre].map((x) => x.y);
      expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    }
  });

  it("cada llamada devuelve un documento nuevo", () => {
    const a = disenoPorDefecto(pieza("a", "post"), estudio);
    a.elementos.titulo.x = 50;
    expect(disenoPorDefecto(pieza("a", "post"), estudio).elementos.titulo.x).not.toBe(50);
  });
});
