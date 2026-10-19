import { FORMATOS, PLANES, type EstadoCuenta, type Estudio, type Evento, type Formato, type Pieza, type Plan } from "@/lib/tipos";
import { precioCm } from "@/lib/precios";
import type { Ajustes, Ficha } from "./almacen";

// ESTIMACIÓN DE RESPALDO, no una medición. El gasto real sale de `uso_ia` (función resumen_uso_ia) y es
// lo que se muestra siempre que la cuenta tenga filas. Estos valores solo se usan cuando no las hay
// (cuentas anteriores al registro de uso, la demostración o si la lectura falla) y también los importa
// lib/ia/acceso.ts como costo de reserva si la IA no informa el gasto. Calibrados con Haiku 5.5: una
// pieza de texto cuesta del orden de USD 0,0006 a 0,002. Se muestran siempre marcados como "estimado".
export const COSTO_USD: Record<Formato, number> = {
  post: 0.0008,
  carrusel: 0.0015,
  historia: 0.0006,
  reel: 0.002,
};

// Categorías con las que la base agrupa el uso (columna generada `categoria` de uso_ia).
export const CATEGORIAS_USO = ["texto", "foto", "video", "fondo"] as const;
export type CategoriaUso = (typeof CATEGORIAS_USO)[number];
export const NOMBRE_CATEGORIA: Record<CategoriaUso, string> = {
  texto: "Texto",
  foto: "Fotos",
  video: "Video",
  fondo: "Fondos IA",
};

export type UsoCuenta = Record<CategoriaUso, { pedidos: number; usd: number }>;
export type UsoPorCuenta = Record<string, UsoCuenta>;
// Lo leído de la base: el mes anterior, el mes en curso y el total desde siempre.
export interface UsoReal {
  mes: UsoPorCuenta;
  anterior: UsoPorCuenta;
  total: UsoPorCuenta;
}

export const usoVacio = (): UsoCuenta => ({
  texto: { pedidos: 0, usd: 0 },
  foto: { pedidos: 0, usd: 0 },
  video: { pedidos: 0, usd: 0 },
  fondo: { pedidos: 0, usd: 0 },
});

export const totalUso = (u: UsoCuenta) => CATEGORIAS_USO.reduce((s, c) => s + u[c].usd, 0);
const pedidosUso = (u: UsoCuenta) => CATEGORIAS_USO.reduce((s, c) => s + u[c].pedidos, 0);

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
  // true si usd sale de uso_ia; false si es la estimación de respaldo (todo se cuenta como texto).
  real: boolean;
  porCategoria: Record<CategoriaUso, { pedidos: number; usd: number }>;
  pedidos: number;
}

// Piezas armadas para el mes más las veces que se pidieron cambios (cada una vuelve a generar).
// Con `uso` (filas reales de la cuenta en ese período) el gasto es el medido; sin él, la estimación.
export function consumoDelMes(
  estudioId: string,
  piezas: Pieza[],
  historial: Evento[],
  mes: string,
  uso?: UsoCuenta | null,
): ConsumoMes {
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
  if (uso && pedidosUso(uso) > 0) {
    return { piezas: cantidad, regeneraciones, usd: totalUso(uso), porFormato, real: true, porCategoria: uso, pedidos: pedidosUso(uso) };
  }
  const porCategoria = usoVacio();
  porCategoria.texto = { pedidos: cantidad + regeneraciones, usd };
  return { piezas: cantidad, regeneraciones, usd, porFormato, real: false, porCategoria, pedidos: cantidad + regeneraciones };
}

// Lo que se cobra por mes: la tabla del plan o, si contrató varias marcas, la del Multimarcas.
export function ingresoDe(estudio: Estudio, ajustes: Ajustes): number | null {
  if (estudio.marcasContratadas) {
    return precioCm(estudio.marcasContratadas, ajustes.cmPorMarca, ajustes.cmExtra, estudio.reelMensual);
  }
  return ajustes.precios[estudio.plan];
}

// Primer mes gratis: cuántos días faltan para que termine (negativo = ya terminó sin cobrarse).
export interface Prueba {
  hasta: string; // AAAA-MM-DD
  dias: number;
  // "gratis" falta más de una semana · "por-vencer" 7 días o menos · "terminada" ya pasó y no hay cobro
  fase: "gratis" | "por-vencer" | "terminada";
}

export const DIAS_AVISO = 7;

export type Rentabilidad = "rentable" | "ajustar" | "perdida" | "sin-datos" | "suspendida";

export interface Cliente {
  estudio: Estudio;
  estado: EstadoCuenta;
  consumo: ConsumoMes;
  anterior: ConsumoMes;
  // Gasto real acumulado desde siempre (null si no se pudo leer o la cuenta no tiene filas).
  totalUsd: number | null;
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
  cobro: "al-dia" | "vencido" | "sin-cobros" | "prueba";
  // Solo mientras no haya un cobro pagado con monto: el primer mes gratis.
  prueba: Prueba | null;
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
  uso?: UsoReal | null,
): Cliente {
  const de = (m?: UsoPorCuenta) => m?.[estudio.slug] ?? m?.[estudio.id] ?? null;
  const consumo = consumoDelMes(estudio.id, piezas, historial, mes, de(uso?.mes));
  const anterior = consumoDelMes(estudio.id, piezas, historial, mesAnterior(mes), de(uso?.anterior));
  const tot = de(uso?.total);
  const totalUsd = tot && pedidosUso(tot) > 0 ? totalUso(tot) : null;
  const propias = piezas.filter((p) => p.estudioId === estudio.id);
  const ultima = propias.reduce<string | null>((max, p) => (!max || p.actualizada > max ? p.actualizada : max), null);
  const porRevisar = propias.filter((p) => p.estado === "pendiente" || p.estado === "cambios").length;

  const ingreso = ingresoDe(estudio, ajustes);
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

  // El mes gratis dura hasta `pruebaHasta` (se guarda al darse de alta). Deja de ser prueba cuando hay un cobro real.
  const pagoReal = ficha?.cobros.some((x) => x.estado === "pagado" && (x.monto ?? 0) > 0) ?? false;
  let prueba: Prueba | null = null;
  if (estudio.pruebaHasta && !pagoReal) {
    const dias = Math.floor((Date.parse(`${estudio.pruebaHasta}T23:59:59`) - ahora) / DIA);
    prueba = {
      hasta: estudio.pruebaHasta,
      dias,
      fase: dias < 0 ? "terminada" : dias <= DIAS_AVISO ? "por-vencer" : "gratis",
    };
  }

  return {
    estudio,
    estado,
    desde: ficha?.desde ?? null,
    proximoCobro,
    prueba,
    cobro: prueba
      ? prueba.fase === "terminada"
        ? "vencido"
        : "prueba"
      : !ficha || ficha.cobros.length === 0
        ? "sin-cobros"
        : vencido
          ? "vencido"
          : "al-dia",
    consumo,
    anterior,
    totalUsd,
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

// Con 4 decimales cuando es menos de un centavo, para que una pieza de USD 0,0006 no se vea "0,00".
export const dolares = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n !== 0 && Math.abs(n) < 0.01 ? 4 : 2,
    maximumFractionDigits: n !== 0 && Math.abs(n) < 0.01 ? 4 : 2,
  }).format(n);

// Costo del mes de un conjunto de cuentas, en total y por categoría; `estimadas` cuenta las que no tienen uso real.
export function sumarConsumo(clientes: Cliente[]) {
  const porCategoria = usoVacio();
  let usd = 0;
  let pedidos = 0;
  let estimadas = 0;
  for (const c of clientes) {
    usd += c.consumo.usd;
    pedidos += c.consumo.pedidos;
    if (!c.consumo.real) estimadas++;
    for (const k of CATEGORIAS_USO) {
      porCategoria[k].usd += c.consumo.porCategoria[k].usd;
      porCategoria[k].pedidos += c.consumo.porCategoria[k].pedidos;
    }
  }
  return { usd, pedidos, estimadas, porCategoria };
}
