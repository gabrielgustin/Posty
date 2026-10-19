// Ganancia neta real del negocio. Cálculo PURO (sin red ni React). Todo en pesos (ARS); los meses son 'AAAA-MM'.
// Redondeo: a 2 decimales recién al armar el resultado, nunca en pasos intermedios.
//
// Fórmulas (m = mes):
//   I  = Σ monto de cobros 'pagado' en m
//   C  = Σ comisión real del cobro, o monto × comisionPct/100 si no está cargada
//   T  = Σ por impuesto vigente en m de I × porcentaje/100   (vigente: desde <= m y (hasta null o >= m))
//   V  = Σ costo_usd del uso en m × cotización de m  (V_pruebas = la parte de cuentas en prueba)
//   F  = Σ costos fijos vigentes en m (los USD × cotización de m)
//   GN = I − C − T − V − F        margen = GN / I
//   Por cliente: GN_c = I_c − C_c − T_c − V_c − F / N_m  (N_m = clientes que pagan; un grupo Multimarcas = 1)

export type MesAAAAMM = string;
export type Moneda = "USD" | "ARS";

export type CostoFijo = {
  id?: string;
  concepto: string;
  monto: number;
  moneda: Moneda;
  desde: MesAAAAMM;
  hasta?: MesAAAAMM | null;
  nota?: string | null;
};
export type Impuesto = {
  id?: string;
  concepto: string;
  porcentaje: number;
  desde: MesAAAAMM;
  hasta?: MesAAAAMM | null;
  nota?: string | null;
};
export type Cotizacion = { mes: MesAAAAMM; pesosPorUsd: number; tipo?: string };
export type CobroFin = {
  id?: string;
  cuentaId: string;
  grupo?: string | null;
  mes: MesAAAAMM;
  monto: number;
  comision?: number | null;
  impuestos?: number | null;
  estado: "pagado" | "vencido";
};
export type UsoMes = { mes: MesAAAAMM; cuentaId: string; categoria: string; costoUsd: number; enPrueba: boolean };

export type DatosFinanzas = {
  costosFijos: CostoFijo[];
  impuestos: Impuesto[];
  cotizaciones: Cotizacion[];
  cobros: CobroFin[];
  uso: UsoMes[];
  /** Comisión por defecto (%) para los cobros sin comisión real. */
  comisionPct: number;
  /** Dólar de los ajustes: último recurso cuando no hay ninguna cotización mensual. */
  cotizacionActual?: number | null;
  /** cuentaId → grupo, para sumar al cliente el uso de cuentas que no tienen cobro. */
  grupos?: Record<string, string>;
  /** Datos inventados para ver la pantalla sin base. */
  ejemplo?: boolean;
};

export type CotizacionDeMes = { valor: number; estimada: boolean };
export type Detalle = { concepto: string; monto: number };

export type FilaMes = {
  mes: MesAAAAMM;
  ingresos: number;
  comision: number;
  impuestos: number;
  detalleImpuestos: Detalle[];
  /** Gasto de IA total del mes en pesos (incluye pruebas). */
  costoIa: number;
  costoIaPagantes: number;
  /** Lo que costaron las cuentas en prueba (ya está restado en gananciaNeta). */
  costoPruebas: number;
  costosFijos: number;
  detalleFijos: Detalle[];
  gananciaNeta: number;
  /** En porcentaje (0–100, 2 decimales); null si no hubo ingresos. */
  margenNeto: number | null;
  clientesPagan: number;
  /** Dólar usado; null si el mes no necesitó convertir nada. */
  cotizacion: number | null;
  cotizacionEstimada: boolean;
};

export type FilaCliente = {
  clave: string; // grupo o cuenta
  cuentaIds: string[];
  ingresos: number;
  comision: number;
  impuestos: number;
  costoIa: number;
  costoFijoAsignado: number;
  gananciaNeta: number;
  margenNeto: number | null;
};

export type PuntoEquilibrio = {
  mes: MesAAAAMM;
  costosFijos: number;
  clientesPagan: number;
  /** Promedios por cliente que paga. */
  precioMedio: number;
  comisionMedia: number;
  impuestoMedio: number;
  iaMedia: number;
  /** precioMedio − comisión − impuesto − IA: lo que deja cada cliente antes de los fijos. */
  aporteMedio: number;
  /** Clientes que hacen falta para cubrir los fijos (redondeado hacia arriba); null si no se puede calcular. */
  clientesNecesarios: number | null;
};

// ── Meses ─────────────────────────────────────────────────────────────────────────────────────────
const FORMATO_MES = /^\d{4}-\d{2}$/;
export const esMes = (m: string) => FORMATO_MES.test(m) && Number(m.slice(5)) >= 1 && Number(m.slice(5)) <= 12;

export function sumarMeses(mes: MesAAAAMM, n: number): MesAAAAMM {
  const idx = Number(mes.slice(0, 4)) * 12 + (Number(mes.slice(5)) - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** Meses de `desde` a `hasta`, ambos incluidos. Vacío si `desde` es posterior. */
export function mesesEntre(desde: MesAAAAMM, hasta: MesAAAAMM): MesAAAAMM[] {
  const r: MesAAAAMM[] = [];
  for (let m = desde; m <= hasta && r.length < 600; m = sumarMeses(m, 1)) r.push(m);
  return r;
}

const vigente = (x: { desde: string; hasta?: string | null }, mes: MesAAAAMM) =>
  x.desde <= mes && (x.hasta == null || x.hasta >= mes);

export const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

// ── Cotización ────────────────────────────────────────────────────────────────────────────────────
/** Dólar del mes; si falta, el del último mes anterior cargado (estimada); si no hay, el actual de ajustes (estimada). */
export function cotizacionDe(datos: DatosFinanzas, mes: MesAAAAMM): CotizacionDeMes {
  const exacta = datos.cotizaciones.find((c) => c.mes === mes);
  if (exacta) return { valor: exacta.pesosPorUsd, estimada: false };
  const previas = datos.cotizaciones.filter((c) => c.mes < mes).sort((a, b) => (a.mes < b.mes ? 1 : -1));
  if (previas[0]) return { valor: previas[0].pesosPorUsd, estimada: true };
  if (datos.cotizacionActual && datos.cotizacionActual > 0) return { valor: datos.cotizacionActual, estimada: true };
  throw new Error(`Falta la cotización del dólar para ${mes}: cargá el dólar de la tarjeta de ese mes.`);
}

// ── Núcleo sin redondear ──────────────────────────────────────────────────────────────────────────
function claveDe(datos: DatosFinanzas, cuentaId: string, grupoCobro?: string | null): string {
  return grupoCobro || datos.grupos?.[cuentaId] || cuentaId;
}

function nucleo(datos: DatosFinanzas, mes: MesAAAAMM) {
  const pagados = datos.cobros.filter((c) => c.mes === mes && c.estado === "pagado");
  const ingresos = pagados.reduce((s, c) => s + c.monto, 0);
  const comisionDe = (c: CobroFin) => (c.comision != null ? c.comision : (c.monto * datos.comisionPct) / 100);
  const comision = pagados.reduce((s, c) => s + comisionDe(c), 0);
  const vigentes = datos.impuestos.filter((i) => vigente(i, mes));
  const pctImpuestos = vigentes.reduce((s, i) => s + i.porcentaje, 0);

  // Dólar: solo se exige cuando hay algo en dólares que convertir.
  const usos = datos.uso.filter((u) => u.mes === mes);
  const fijos = datos.costosFijos.filter((f) => vigente(f, mes));
  const hayUsd = usos.some((u) => u.costoUsd > 0) || fijos.some((f) => f.moneda === "USD" && f.monto > 0);
  const cot = hayUsd ? cotizacionDe(datos, mes) : null;
  const dolar = cot?.valor ?? 0;

  const usdPruebas = usos.filter((u) => u.enPrueba).reduce((s, u) => s + u.costoUsd, 0);
  const usdPagantes = usos.filter((u) => !u.enPrueba).reduce((s, u) => s + u.costoUsd, 0);
  const costosFijos = fijos.reduce((s, f) => s + (f.moneda === "USD" ? f.monto * dolar : f.monto), 0);

  const claves = new Set(pagados.map((c) => claveDe(datos, c.cuentaId, c.grupo)));
  return { pagados, ingresos, comision, comisionDe, vigentes, pctImpuestos, cot, dolar, usos, fijos, usdPruebas, usdPagantes, costosFijos, claves };
}

export function calcularMes(datos: DatosFinanzas, mes: MesAAAAMM): FilaMes {
  const n = nucleo(datos, mes);
  const impuestos = (n.ingresos * n.pctImpuestos) / 100;
  const costoPruebas = n.usdPruebas * n.dolar;
  const costoIaPagantes = n.usdPagantes * n.dolar;
  const costoIa = costoPruebas + costoIaPagantes;
  const gn = n.ingresos - n.comision - impuestos - costoIa - n.costosFijos;
  return {
    mes,
    ingresos: redondear(n.ingresos),
    comision: redondear(n.comision),
    impuestos: redondear(impuestos),
    detalleImpuestos: n.vigentes.map((i) => ({ concepto: i.concepto, monto: redondear((n.ingresos * i.porcentaje) / 100) })),
    costoIa: redondear(costoIa),
    costoIaPagantes: redondear(costoIaPagantes),
    costoPruebas: redondear(costoPruebas),
    costosFijos: redondear(n.costosFijos),
    detalleFijos: n.fijos.map((f) => ({ concepto: f.concepto, monto: redondear(f.moneda === "USD" ? f.monto * n.dolar : f.monto) })),
    gananciaNeta: redondear(gn),
    margenNeto: n.ingresos > 0 ? redondear((gn / n.ingresos) * 100) : null,
    clientesPagan: n.claves.size,
    cotizacion: n.cot ? n.cot.valor : null,
    cotizacionEstimada: n.cot?.estimada ?? false,
  };
}

/** Un renglón por cliente que PAGA en el mes (un grupo Multimarcas es uno solo), de mayor a menor ganancia. */
export function calcularPorCliente(datos: DatosFinanzas, mes: MesAAAAMM): FilaCliente[] {
  const n = nucleo(datos, mes);
  const N = n.claves.size;
  if (N === 0) return [];
  const fijoCada = n.costosFijos / N;
  const filas = [...n.claves].map((clave) => {
    const suyos = n.pagados.filter((c) => claveDe(datos, c.cuentaId, c.grupo) === clave);
    const ing = suyos.reduce((s, c) => s + c.monto, 0);
    const com = suyos.reduce((s, c) => s + n.comisionDe(c), 0);
    const imp = (ing * n.pctImpuestos) / 100;
    const usd = n.usos.filter((u) => claveDe(datos, u.cuentaId) === clave).reduce((s, u) => s + u.costoUsd, 0);
    const ia = usd * n.dolar;
    const gn = ing - com - imp - ia - fijoCada;
    const cuentaIds = [...new Set([...suyos.map((c) => c.cuentaId), ...n.usos.filter((u) => claveDe(datos, u.cuentaId) === clave).map((u) => u.cuentaId)])];
    return {
      clave,
      cuentaIds,
      ingresos: redondear(ing),
      comision: redondear(com),
      impuestos: redondear(imp),
      costoIa: redondear(ia),
      costoFijoAsignado: redondear(fijoCada),
      gananciaNeta: redondear(gn),
      margenNeto: ing > 0 ? redondear((gn / ing) * 100) : null,
    };
  });
  return filas.sort((a, b) => b.gananciaNeta - a.gananciaNeta || (a.clave < b.clave ? -1 : 1));
}

/** Cuántos clientes que pagan hacen falta para cubrir los costos fijos, con los promedios del mes. */
export function puntoEquilibrio(datos: DatosFinanzas, mes: MesAAAAMM): PuntoEquilibrio {
  const n = nucleo(datos, mes);
  const N = n.claves.size;
  const base = { mes, costosFijos: redondear(n.costosFijos), clientesPagan: N };
  if (N === 0) {
    return { ...base, precioMedio: 0, comisionMedia: 0, impuestoMedio: 0, iaMedia: 0, aporteMedio: 0, clientesNecesarios: null };
  }
  const precio = n.ingresos / N;
  const com = n.comision / N;
  const imp = (n.ingresos * n.pctImpuestos) / 100 / N;
  const ia = (n.usdPagantes * n.dolar) / N;
  const aporte = precio - com - imp - ia;
  return {
    ...base,
    precioMedio: redondear(precio),
    comisionMedia: redondear(com),
    impuestoMedio: redondear(imp),
    iaMedia: redondear(ia),
    aporteMedio: redondear(aporte),
    clientesNecesarios: aporte > 0 ? Math.ceil(n.costosFijos / aporte - 1e-9) : null,
  };
}

/** Los últimos `cantidad` meses terminando en `hasta`, del más viejo al más nuevo. */
export function serieMeses(datos: DatosFinanzas, hasta: MesAAAAMM, cantidad: number): FilaMes[] {
  return mesesEntre(sumarMeses(hasta, -(Math.max(1, cantidad) - 1)), hasta).map((m) => calcularMes(datos, m));
}
