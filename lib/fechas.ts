// Las fechas de las piezas son "AAAA-MM-DD" sin zona horaria: se arman y se
// leen siempre en UTC para que el día no se corra según el huso del navegador.

export function aISO(anio: number, mes: number, dia: number) {
  return `${anio}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function hoyISO() {
  const h = new Date();
  return aISO(h.getFullYear(), h.getMonth(), h.getDate());
}

function comoFecha(iso: string) {
  return new Date(iso + "T00:00:00Z");
}

function formatear(iso: string, opciones: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-AR", { ...opciones, timeZone: "UTC" }).format(comoFecha(iso));
}

export function fechaLarga(iso: string) {
  return formatear(iso, { weekday: "long", day: "numeric", month: "long" });
}

export function fechaCorta(iso: string) {
  return formatear(iso, { weekday: "short", day: "numeric", month: "short" });
}

export function nombreMes(anio: number, mes: number) {
  const texto = formatear(aISO(anio, mes, 1), { month: "long", year: "numeric" });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function fechaHora(isoCompleto: string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoCompleto));
}

// Semanas del mes de lunes a domingo; null en los huecos de otros meses.
export function semanasDelMes(anio: number, mes: number): (string | null)[][] {
  const primerDia = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7;
  const cantidad = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const celdas: (string | null)[] = Array(primerDia).fill(null);
  for (let d = 1; d <= cantidad; d++) celdas.push(aISO(anio, mes, d));
  while (celdas.length % 7 !== 0) celdas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}

export const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
