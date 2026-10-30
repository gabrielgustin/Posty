import { describe, expect, it } from "vitest";
import { analizarPixeles, necesitaPlaca, quitarFondoBlanco } from "@/lib/logo";

// Imagen de prueba: ancho × alto, con una función que da el color de cada píxel.
const imagen = (ancho: number, alto: number, color: (x: number, y: number) => [number, number, number, number]) => {
  const d = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) d.set(color(x, y), (y * ancho + x) * 4);
  return d;
};
const AZUL: [number, number, number, number] = [10, 30, 140, 255];
const BLANCO: [number, number, number, number] = [255, 255, 255, 255];
const NADA: [number, number, number, number] = [0, 0, 0, 0];
// Logo de 20 × 20: un cuadrado azul de 8 × 8 en el centro, sobre `fondo`.
const logoSobre = (fondo: [number, number, number, number]) => imagen(20, 20, (x, y) => (x >= 6 && x < 14 && y >= 6 && y < 14 ? AZUL : fondo));

describe("análisis del logo", () => {
  it("reconoce un logo con recuadro blanco", () => {
    const i = analizarPixeles(logoSobre(BLANCO), 20, 20);
    expect(i.fondoBlanco).toBe(true);
    expect(i.transparente).toBe(false);
    expect(i.luz).toBeLessThan(0.1); // la luz se mide sin el blanco del recuadro
  });
  it("reconoce un PNG sin fondo", () => {
    const i = analizarPixeles(logoSobre(NADA), 20, 20);
    expect(i.transparente).toBe(true);
    expect(i.fondoBlanco).toBe(false);
  });
  it("quita el blanco de afuera pero conserva el de adentro", () => {
    const d = imagen(20, 20, (x, y) => (x >= 4 && x < 16 && y >= 4 && y < 16 ? (x >= 9 && x < 11 && y >= 9 && y < 11 ? BLANCO : AZUL) : BLANCO));
    const salida = quitarFondoBlanco(d, 20, 20);
    expect(salida[3]).toBe(0); // esquina: transparente
    expect(salida[(5 * 20 + 5) * 4 + 3]).toBe(255); // azul: queda
    expect(salida[(10 * 20 + 10) * 4 + 3]).toBe(255); // blanco encerrado por el azul: queda
    expect(analizarPixeles(salida, 20, 20).transparente).toBe(true);
  });
});

describe("¿placa clara detrás del logo?", () => {
  const conFondo = analizarPixeles(logoSobre(BLANCO), 20, 20);
  const sinFondo = analizarPixeles(logoSobre(NADA), 20, 20);
  it("con recuadro blanco, sí sobre un color y no sobre blanco", () => {
    expect(necesitaPlaca(conFondo, "#0A1E8C")).toBe(true);
    expect(necesitaPlaca(conFondo, "#FFFFFF")).toBe(false);
  });
  it("sin fondo, solo si el logo no contrasta con el fondo", () => {
    expect(necesitaPlaca(sinFondo, "#0A1E8C")).toBe(true); // azul oscuro sobre azul oscuro
    expect(necesitaPlaca(sinFondo, "#FFFFFF")).toBe(false);
  });
  it("sin análisis todavía, se dibuja como siempre", () => {
    expect(necesitaPlaca(undefined, "#000000")).toBe(false);
  });
});
