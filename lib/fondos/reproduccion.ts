// Reloj compartido de los fondos animados en pantalla: un solo temporizador mueve todas las vistas previas
// a la vez, y un solo botón de pausa las frena. No hace nada en el servidor.

type Oyente = () => void;

let pausado = false;
// Milisegundos de movimiento acumulados (no avanza mientras está en pausa).
let reloj = 0;
let anterior = 0;
let cuadro = 0;
const alPausar = new Set<Oyente>();
const alCuadro = new Set<Oyente>();

// Un cuadro cada ~33 ms (30 por segundo) alcanza para un movimiento lento y gasta la mitad que 60.
const PASO_MINIMO = 1000 / 30 - 2;

function ciclo(ahora: number) {
  cuadro = 0;
  if (alCuadro.size === 0 || pausado) return;
  cuadro = requestAnimationFrame(ciclo);
  const dt = ahora - anterior;
  if (dt < PASO_MINIMO) return;
  anterior = ahora;
  // Si la pestaña estuvo oculta, no se salta de golpe: se descartan los saltos largos.
  reloj += Math.min(dt, 100);
  alCuadro.forEach((f) => f());
}

function arrancar() {
  if (cuadro || pausado || alCuadro.size === 0 || typeof requestAnimationFrame === "undefined") return;
  anterior = performance.now();
  cuadro = requestAnimationFrame(ciclo);
}

export const estaPausado = () => pausado;
export const relojActual = () => reloj;

export function pausar(valor: boolean) {
  if (pausado === valor) return;
  pausado = valor;
  if (!valor) arrancar();
  alPausar.forEach((f) => f());
}

export function alCambiarPausa(f: Oyente) {
  alPausar.add(f);
  return () => {
    alPausar.delete(f);
  };
}

// Pide `f` en cada cuadro mientras haya alguien mirando. Devuelve cómo dejar de pedirlo.
export function alAvanzarCuadro(f: Oyente) {
  alCuadro.add(f);
  arrancar();
  return () => {
    alCuadro.delete(f);
  };
}

export const faseDelReloj = (duracionSegundos: number) => ((reloj / (duracionSegundos * 1000)) % 1 + 1) % 1;
