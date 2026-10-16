import { describe, expect, it } from "vitest";
import { validarDiseno } from "@/lib/diseno/esquema";
import { disenoPorDefecto } from "@/lib/diseno/por-defecto";
import { categoriasDe, elegirFondo } from "../elegir";
import { fondoPorId } from "../registro";
import { MARCAS } from "./paletas";

const pieza = (id: string, formato: "post" | "historia" = "post") => ({ id, formato });

// Simula un mes: cada pieza nueva ve los fondos de las anteriores.
function mes(marca = MARCAS[0], cantidad = 20) {
  const usados: string[] = [];
  for (let i = 0; i < cantidad; i++) usados.push(elegirFondo(pieza(`p${i}`, i % 3 ? "historia" : "post"), marca, usados).id);
  return usados;
}

describe("elegirFondo", () => {
  it("es determinista", () => {
    expect(elegirFondo(pieza("abc"), MARCAS[0], ["aurora"])).toEqual(elegirFondo(pieza("abc"), MARCAS[0], ["aurora"]));
    expect(mes()).toEqual(mes());
  });

  it("nunca repite el fondo de la pieza anterior y varía en el mes", () => {
    for (const marca of MARCAS) {
      const usados = mes(marca);
      for (let i = 1; i < usados.length; i++) expect(usados[i], `${marca.id} ${i}`).not.toBe(usados[i - 1]);
      expect(new Set(usados).size, marca.id).toBeGreaterThanOrEqual(12);
    }
  });

  it("prefiere los estilos que van con la marca", () => {
    for (const marca of MARCAS) {
      const usados = mes(marca, 9);
      const afines = usados.filter((id) => categoriasDe(marca).includes(fondoPorId(id)!.categoria));
      expect(afines.length, marca.id).toBeGreaterThanOrEqual(7);
    }
  });

  it("marcas distintas eligen distinto", () => {
    expect(mes(MARCAS[0], 6)).not.toEqual(mes(MARCAS[2], 6));
  });

  it("devuelve un fondo válido para el documento de diseño, con los parámetros en rango", () => {
    for (let i = 0; i < 30; i++) {
      const fondo = elegirFondo(pieza(`q${i}`), MARCAS[i % 3], []);
      const d = { ...disenoPorDefecto({ id: `q${i}`, formato: "post", contenido: { titulo: "", bajada: "", puntos: [], cierre: "", texto: "", hashtags: [] } }, MARCAS[0]), fondo };
      expect(validarDiseno(d).ok).toBe(true);
      const def = fondoPorId(fondo.id)!;
      for (const [k, v] of Object.entries(fondo.params)) {
        const r = def.params[k as keyof typeof fondo.params];
        expect(v).toBeGreaterThanOrEqual(r.min);
        expect(v).toBeLessThanOrEqual(r.max);
      }
    }
  });

  it("el post toma la variante de siempre y las historias el primario", () => {
    expect(elegirFondo(pieza("h1", "historia"), MARCAS[0], []).variante).toBe("primario");
    expect(["primario", "secundario", "fondo"]).toContain(elegirFondo(pieza("p1"), MARCAS[0], []).variante);
  });
});

describe("elegirFondo con preferencia", () => {
  const CATEGORIAS_PRUEBA = ["minimalista", "geometrico", "textura", "elegante", "organico", "vibrante"] as const;

  it("una categoría preferida manda sobre la afinidad por tipografía, sigue variando y no repite el último", () => {
    for (const categoria of CATEGORIAS_PRUEBA)
      for (const marca of MARCAS) {
        const usados: string[] = [];
        for (let i = 0; i < 12; i++) usados.push(elegirFondo(pieza(`p${i}`), marca, usados, { categoria }).id);
        for (const id of usados) expect(fondoPorId(id)!.categoria, `${marca.id} ${categoria}`).toBe(categoria);
        for (let i = 1; i < usados.length; i++) expect(usados[i]).not.toBe(usados[i - 1]);
        expect(new Set(usados).size, `${marca.id} ${categoria}`).toBeGreaterThanOrEqual(4);
      }
  });

  it("sin preferencia sigue igual que antes y nunca elige el color liso solo", () => {
    expect(elegirFondo(pieza("abc"), MARCAS[0], ["aurora"], {})).toEqual(elegirFondo(pieza("abc"), MARCAS[0], ["aurora"]));
    for (const marca of MARCAS) expect(mes(marca, 40)).not.toContain("color-liso");
  });

  it("el color liso alterna primario y secundario", () => {
    const usados: string[] = [];
    const variantes: (string | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      const f = elegirFondo(pieza(`l${i}`), MARCAS[0], usados, { liso: true });
      expect(f.id).toBe("color-liso");
      variantes.push(f.variante);
      usados.push(f.id);
    }
    expect(variantes).toEqual(["primario", "secundario", "primario", "secundario"]);
  });
});

