import { FORMATOS, PLANES, type EstadoCuenta, type Estudio, type Evento, type Formato, type Pieza, type Plan } from "@/lib/tipos";
import type { Ajustes, Ficha } from "./almacen";

// Consumo estimado de IA por pieza, en dólares. NO ES UNA MEDICIÓN: hasta que exista la tabla
// `uso_ia` (docs/ARQUITECTURA.md) se calcula con estos valores, que parten de la estimación de
// USD 2 a 3 por cuenta y por mes con el plan completo. Se reemplazan por datos reales.
export const COSTO_USD: Record<Formato, number> = {
  post: 0.07,
  carrusel: 0.12,
  historia: 0.04,
  reel: 0.1,
};

export const mesDe = (fecha: string | Date) => {
  if (typeof fecha === "string") return fecha.slice(0, 7);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
};

export function mesAnterior(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

const NOMBRES_MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreMes = (mes: string) => `${NOMBRES_MES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;

export interface ConsumoMes {
  piezas: number;
  regeneraciones: number;
  usd: number;
  porFormato: Record<Formato, { piezas: number; usd: number }>;
}

// Piezas armadas para el mes más las veces que se pidieron cambios (cada una vuelve a generar).
export function consumoDelMes(estudioId: string, piezas: Pieza[], historial: Evento[], mes: string): ConsumoMes {
  const porFormato = Object.fromEntries(
    (Object.keys(FORMATOS) as Formato[]).map((f) => [f, { piezas: 0, usd: 0 }]),
  ) as ConsumoMes["porFormato"];
  let cantidad = 0;
  let usd = 0;
  for (const p of piezas) {
    if (p.estudioId !== estudioId || mesDe(p.fecha) !== mes) continue;
    cantidad++;
    usd += COSTO_USD[p.formato];
    porFormato[p.formato].piezas++;
    porFormato[p.formato].usd += COSTO_USD[p.formato];
  }
  let regeneraciones = 0;
  for (const e of historial) {
    if (e.estudioId !== estudioId || e.accion !== "cambios" || mesDe(e.fecha) !== mes) continue;
    regeneraciones++;
    usd += COSTO_USD[e.formato];
  }
  return { piezas: cantidad, regeneraciones, usd, porFormato };
}

export type Rentabilidad = "rentable" | "ajustar" | "perdida" | "sin-datos" | "suspendida";

export interface Cliente {
  estudio: Estudio;
  estado: EstadoCuenta;
  consumo: ConsumoMes;
  anterior: ConsumoMes;
  ingreso: number | null; // pesos por mes
  costo: number | null; // pesos por mes (consumo + comisión)
  margen: number | null; // pesos
  margenPct: number | null;
  rentabilidad: Rentabilidad;
  ultimaActividad: string | null;
  porRevisar: number;
  diasSinActividad: number | null;
  desde: string | null;
  // Cada cobro cubre un mes; el próximo vence 30 días después del último pagado.
  proximoCobro: string | null;
  cobro: "al-dia" | "vencido" | "sin-cobros";
}

const DIA = 86_400_000;

export function calcularCliente(
  estudio: Estudio,
  estado: EstadoCuenta,
  piezas: Pieza[],
  historial: Evento[],
  ajustes: Ajustes,
  mes: string,
  ahora: number,
  ficha?: Ficha,
): Cliente {
  const consumo = consumoDelMes(estudio.id, piezas, historial, mes);
  const anterior = consumoDelMes(estudio.id, piezas, historial, mesAnterior(mes));
  const propias = piezas.filter((p) => p.estudioId === estudio.id);
  const ultima = propias.reduce<string | null>((max, p) => (!max || p.actualizada > max ? p.actualizada : max), null);
  const porRevisar = propias.filter((p) => p.estado === "pendiente" || p.estado === "cambios").length;

  const ingreso = ajustes.precios[estudio.plan];
  const costoIA = ajustes.cotizacion != null ? consumo.usd * ajustes.cotizacion : null;
  const costo = costoIA != null && ingreso != null ? costoIA + (ingreso * ajustes.comision) / 100 : null;
  const margen = ingreso != null && costo != null ? ingreso - costo : null;
  const margenPct = margen != null && ingreso ? (margen / ingreso) * 100 : null;

  let rentabilidad: Rentabilidad = "sin-datos";
  if (estado === "suspendida") rentabilidad = "suspendida";
  else if (margenPct != null) {
    rentabilidad = margenPct < 0 ? "perdida" : margenPct < ajustes.margenMinimo ? "ajustar" : "rentable";
  }

  const ultimoPago = ficha?.cobros.find((x) => x.estado === "pagado") ?? null;
  const proximoCobro = ultimoPago ? new Date(Date.parse(ultimoPago.fecha) + 30 * DIA).toISOString().slice(0, 10) : null;
  const vencido = ficha?.cobros[0]?.estado === "vencido" || (proximoCobro != null && Date.parse(proximoCobro) < ahora);

  return {
    estudio,
    estado,
    desde: ficha?.desde ?? null,
    proximoCobro,
    cobro: !ficha || ficha.cobros.length === 0 ? "sin-cobros" : vencido ? "vencido" : "al-dia",
    consumo,
    anterior,
    ingreso,
    costo,
    margen,
    margenPct,
    rentabilidad,
    ultimaActividad: ultima,
    porRevisar,
    diasSinActividad: ultima ? Math.max(0, Math.floor((ahora - Date.parse(ultima)) / DIA)) : null,
  };
}

export const NOMBRE_PLAN = (plan: Plan) => PLANES[plan].nombre;

export const pesos = (n: number | null) =>
  n == null ? "—" : new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

export const dolares = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(n);
