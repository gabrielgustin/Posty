import { describe, expect, it } from "vitest";
import { buscarPorTexto } from "@/lib/selector";

const rubros = ["Estudio jurídico", "Salud y bienestar", "Odontología", "Psicología y terapias", "Seguros y finanzas", "Servicios"];

describe("búsqueda por texto en el desplegable", () => {
  it("encuentra por la primera letra, sin importar mayúsculas ni acentos", () => {
    expect(buscarPorTexto(rubros, "o", 0)).toBe(2);
    expect(buscarPorTexto(rubros, "J", -1)).toBe(-1); // empieza con "e", no con "j"
    expect(buscarPorTexto(["Árboles", "Bosque"], "a", 1)).toBe(0);
  });
  it("una letra repetida recorre las opciones que empiezan igual", () => {
    expect(buscarPorTexto(rubros, "s", 1)).toBe(4);
    expect(buscarPorTexto(rubros, "s", 4)).toBe(5);
    expect(buscarPorTexto(rubros, "s", 5)).toBe(1); // da la vuelta
    expect(buscarPorTexto(rubros, "ss", 1)).toBe(4);
  });
  it("con varias letras la opción actual también cuenta", () => {
    expect(buscarPorTexto(rubros, "se", 4)).toBe(4);
    expect(buscarPorTexto(rubros, "ser", 4)).toBe(5);
    expect(buscarPorTexto(rubros, "psic", 0)).toBe(3);
  });
  it("sin coincidencias o sin opciones devuelve -1", () => {
    expect(buscarPorTexto(rubros, "xyz", 0)).toBe(-1);
    expect(buscarPorTexto([], "a", 0)).toBe(-1);
    expect(buscarPorTexto(rubros, "", 0)).toBe(-1);
  });
});
