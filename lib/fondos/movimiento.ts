import type { CapaMovil, Movimiento } from "./tipos";

// Matemática pura del movimiento de los fondos animados. La usan por igual la pantalla (atributos del SVG)
// y la grabación de video (lienzo), así lo que se ve y lo que se descarga es lo mismo.

export const CUADROS_POR_SEGUNDO = 30;
export const DURACION_MINIMA = 6;
export const DURACION_MAXIMA = 8;

// Matriz de transformación [a, b, c, d, e, f], igual para SVG (matrix(...)) y para canvas (setTransform).
export type Matriz = [number, number, number, number, number, number];

export interface EstadoCapa {
  matriz: Matriz;
  opacidad: number;
}

const VUELTA = Math.PI * 2;

// Lleva cualquier valor a [0, 1): 0 y 1 son el mismo punto del bucle.
export const faseDe = (x: number) => ((x % 1) + 1) % 1;

// Pose de una capa en el punto `fase` (0..1) del bucle. En 0 y en 1 es el reposo (matriz identidad, opacidad 1).
export function estadoDeCapa(capa: CapaMovil, fase: number, centro: [number, number]): EstadoCapa {
  const f = faseDe(fase);
  const seno = Math.sin(VUELTA * f);
  const respira = (1 - Math.cos(VUELTA * f)) / 2;
  const dx = (capa.dx ?? 0) * seno;
  const dy = (capa.dy ?? 0) * Math.sin(VUELTA * f * (capa.ciclosY ?? 2));
  const angulo = (((capa.giro ?? 0) * seno) * Math.PI) / 180;
  const escala = 1 + (capa.escala ?? 0) * respira;
  const [px, py] = capa.pivote ?? centro;
  const [cos, sen] = [Math.cos(angulo) * escala, Math.sin(angulo) * escala];
  const a = cos;
  const b = sen;
  const c = -sen;
  const d = cos;
  // Gira y escala alrededor del pivote, y después desplaza.
  const e = dx + px - (a * px + c * py);
  const fy = dy + py - (b * px + d * py);
  return { matriz: [a, b, c, d, e, fy], opacidad: 1 - (capa.opacidad ?? 0) * respira };
}

export const matrizASvg = (m: Matriz) => `matrix(${m.map((x) => Number(x.toFixed(4))).join(" ")})`;

export const centroDe = (ancho: number, alto: number): [number, number] => [ancho / 2, alto / 2];

export function cuadrosDe(movimiento: Movimiento) {
  return Math.round(movimiento.duracion * CUADROS_POR_SEGUNDO);
}

// Desplazamiento más grande (en píxeles) que sufre un punto del lienzo en todo el bucle: sirve para
// comprobar que el movimiento es sutil y no tapa el texto.
export function desplazamientoMaximo(capa: CapaMovil, ancho: number, alto: number, pasos = 120) {
  const centro = centroDe(ancho, alto);
  const esquinas: [number, number][] = [
    [0, 0],
    [ancho, 0],
    [0, alto],
    [ancho, alto],
    centro,
  ];
  let maximo = 0;
  for (let i = 0; i < pasos; i++) {
    const { matriz: [a, b, c, d, e, f] } = estadoDeCapa(capa, i / pasos, centro);
    for (const [x, y] of esquinas) maximo = Math.max(maximo, Math.hypot(a * x + c * y + e - x, b * x + d * y + f - y));
  }
  return maximo;
}
