import { formatoPesos } from "@/lib/precios";
import { esMes, type MesAAAAMM } from "@/lib/admin/finanzas";

export const pesosFin = (n: number) => (n < 0 ? `−${formatoPesos(Math.abs(n))}` : formatoPesos(n));

export function usdFin(n: number): string {
  const dec = Math.abs(n) > 0 && Math.abs(n) < 0.01 ? 4 : 2;
  return `USD ${new Intl.NumberFormat("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n)}`;
}

export const porcentaje = (n: number | null) =>
  n == null ? "—" : `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(n)} %`;

export function nombreMesFin(mes: MesAAAAMM, corto = false): string {
  if (!esMes(mes)) return mes;
  const f = new Intl.DateTimeFormat("es-AR", { month: corto ? "short" : "long", year: corto ? "2-digit" : "numeric", timeZone: "UTC" });
  return f.format(new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1, 1)));
}

/** Acepta "1.250,5" o "1250.5". Devuelve null si no es un número válido. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : null;
}
