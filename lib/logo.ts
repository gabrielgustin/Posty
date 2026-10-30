// Análisis del logo de una marca para que se vea profesional sobre cualquier fondo. Funciones puras sobre los píxeles
// (RGBA, como los da un canvas): no tocan el navegador, así se pueden probar solas.

export interface InfoLogo {
  transparente: boolean; // tiene partes transparentes (un PNG sin fondo)
  fondoBlanco: boolean; // es un recuadro opaco de borde blanco: sobre un color se ve como una calcomanía
  luz: number; // luminancia relativa media de lo que se ve del logo, de 0 (oscuro) a 1 (claro)
}

const canal = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const luminancia = (r: number, g: number, b: number) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
const casiBlanco = (r: number, g: number, b: number) => r >= 235 && g >= 235 && b >= 235;

export function analizarPixeles(d: Uint8ClampedArray | number[], ancho: number, alto: number): InfoLogo {
  const total = ancho * alto;
  let semitransparentes = 0;
  for (let i = 0; i < total; i++) if (d[i * 4 + 3] < 250) semitransparentes++;
  const transparente = semitransparentes / total >= 0.02;

  // Borde: si casi todo el perímetro es blanco y opaco, el logo trae su propio recuadro blanco.
  let borde = 0;
  let bordeBlanco = 0;
  const mirar = (x: number, y: number) => {
    const i = (y * ancho + x) * 4;
    borde++;
    if (d[i + 3] >= 250 && casiBlanco(d[i], d[i + 1], d[i + 2])) bordeBlanco++;
  };
  for (let x = 0; x < ancho; x++) {
    mirar(x, 0);
    mirar(x, alto - 1);
  }
  for (let y = 1; y < alto - 1; y++) {
    mirar(0, y);
    mirar(ancho - 1, y);
  }
  const fondoBlanco = !transparente && borde > 0 && bordeBlanco / borde >= 0.9;

  // Luz media de lo visible: sin el blanco del recuadro, que no es parte del logo.
  let suma = 0;
  let peso = 0;
  for (let i = 0; i < total; i++) {
    const a = d[i * 4 + 3] / 255;
    if (a < 0.1) continue;
    if (fondoBlanco && casiBlanco(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) continue;
    suma += luminancia(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) * a;
    peso += a;
  }
  return { transparente, fondoBlanco, luz: peso > 0 ? suma / peso : 1 };
}

// Vuelve transparente el blanco que toca los bordes (relleno desde afuera): el blanco de adentro del logo se conserva.
export function quitarFondoBlanco(d: Uint8ClampedArray, ancho: number, alto: number): Uint8ClampedArray {
  const salida = new Uint8ClampedArray(d);
  const visto = new Uint8Array(ancho * alto);
  const pila: number[] = [];
  const meter = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= ancho || y >= alto) return;
    const p = y * ancho + x;
    if (visto[p]) return;
    visto[p] = 1;
    if (casiBlanco(salida[p * 4], salida[p * 4 + 1], salida[p * 4 + 2]) || salida[p * 4 + 3] < 250) pila.push(p);
  };
  for (let x = 0; x < ancho; x++) {
    meter(x, 0);
    meter(x, alto - 1);
  }
  for (let y = 0; y < alto; y++) {
    meter(0, y);
    meter(ancho - 1, y);
  }
  while (pila.length) {
    const p = pila.pop()!;
    salida[p * 4 + 3] = 0;
    const x = p % ancho;
    const y = (p - x) / ancho;
    meter(x + 1, y);
    meter(x - 1, y);
    meter(x, y + 1);
    meter(x, y - 1);
  }
  return salida;
}

const lumDeHex = (hex: string) => {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.replace(/./g, "$&$&") : h;
  if (!/^[0-9a-f]{6}$/i.test(n)) return 0;
  return luminancia(parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16));
};

// ¿Conviene poner el logo sobre una placa clara? Sí si trae recuadro blanco y el fondo no es casi blanco, o si lo que se
// ve del logo contrasta menos de 3:1 con el fondo. Sin análisis todavía, no (se dibuja como siempre).
export function necesitaPlaca(info: InfoLogo | undefined, fondo: string): boolean {
  if (!info) return false;
  const f = lumDeHex(fondo);
  if (info.fondoBlanco) return f < 0.85;
  const [a, b] = [info.luz, f].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05) < 3;
}
