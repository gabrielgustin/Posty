// Lo que comparten los scripts de evaluación: argumentos, variables de entorno, costo acumulado,
// carpeta de salida y embeddings falsos para correr sin gastar.
//
// IMPORTANTE: este módulo se importa primero en cada script. Carga las variables OPENROUTER_* de
// .env.local ANTES de que se evalúe lib/ia (que lee el modelo al importarse). Con --simulado no lee
// .env.local y además borra la clave del entorno, así que es imposible que salga una llamada real.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { palabrasClave } from "@/lib/texto";

export const ARGV = process.argv.slice(2);
export const bandera = (nombre: string) => ARGV.includes(`--${nombre}`);
export const valor = (nombre: string) => ARGV.find((a) => a.startsWith(`--${nombre}=`))?.slice(nombre.length + 3);
export const SIMULADO = bandera("simulado");

// Solo las variables de OpenRouter: nada de Supabase ni de otras claves.
export function cargarEntornoOpenRouter() {
  if (!existsSync(".env.local")) return;
  for (const linea of readFileSync(".env.local", "utf8").split("\n")) {
    const m = linea.match(/^\s*(OPENROUTER_[A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

if (SIMULADO) delete process.env.OPENROUTER_API_KEY;
else cargarEntornoOpenRouter();

export const hayClave = () => Boolean(process.env.OPENROUTER_API_KEY);

// ── Costo ────────────────────────────────────────────────────────────────────
export class TopeSuperado extends Error {
  constructor(
    public gastado: number,
    public tope: number,
  ) {
    super(`Se superó el tope de seguridad: USD ${gastado.toFixed(4)} > USD ${tope.toFixed(2)}.`);
  }
}

// Lo mínimo que se necesita del `Uso` que devuelve lib/ia (costo real y tokens).
export interface UsoMinimo {
  costoUsd: number;
  tokensEntrada?: number;
  tokensSalida?: number;
}

export class Gasto {
  total = 0;
  llamadas = 0;
  tokensEntrada = 0;
  tokensSalida = 0;
  porEtapa: Record<string, number> = {};
  constructor(public tope: number) {}
  // Suma lo que costó una llamada y corta la corrida si pasa el tope.
  sumar(uso: UsoMinimo | number | undefined, etapa: string) {
    const u = typeof uso === "number" ? { costoUsd: uso } : uso;
    if (!u || !u.costoUsd) return;
    this.total += u.costoUsd;
    this.llamadas++;
    this.tokensEntrada += u.tokensEntrada ?? 0;
    this.tokensSalida += u.tokensSalida ?? 0;
    this.porEtapa[etapa] = (this.porEtapa[etapa] ?? 0) + u.costoUsd;
    if (this.total > this.tope) throw new TopeSuperado(this.total, this.tope);
  }
}

export const usd = (n: number) => `USD ${n.toFixed(4).replace(".", ",")}`;

// ── Salida ───────────────────────────────────────────────────────────────────
export const CARPETA_SALIDA = join("scripts", "salida");

export function escribirSalida(nombre: string, contenido: string | object) {
  mkdirSync(CARPETA_SALIDA, { recursive: true });
  const ruta = join(CARPETA_SALIDA, nombre);
  writeFileSync(ruta, typeof contenido === "string" ? contenido : JSON.stringify(contenido, null, 2) + "\n");
  return ruta;
}

export function leerSalida<T>(nombre: string): T | null {
  const ruta = join(CARPETA_SALIDA, nombre);
  if (!existsSync(ruta)) return null;
  try {
    return JSON.parse(readFileSync(ruta, "utf8")) as T;
  } catch {
    return null;
  }
}

// ── Embeddings falsos (deterministas, sin red) ───────────────────────────────
// Bolsa de raíces de palabras en 256 dimensiones. No capta el significado como un modelo real, pero
// sirve para detectar textos casi iguales y deja correr todo el circuito gratis.
function fnv(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function vectorFalso(texto: string, dim = 256): number[] {
  const v = new Array<number>(dim).fill(0);
  for (const palabra of palabrasClave(texto)) {
    const raiz = palabra.slice(0, 5);
    const h = fnv(raiz);
    v[h % dim] += h & 0x100 ? 1 : -1;
  }
  return v;
}

// ── Varios ───────────────────────────────────────────────────────────────────
export const promedio = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0);
export const redondear = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
export const unicos = <T>(lista: T[]) => [...new Set(lista)];
export const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0);
