import { supabase, hayBaseDeDatos } from "@/lib/supabase/cliente";
import { esMes, mesesEntre, sumarMeses, type CobroFin, type CostoFijo, type DatosFinanzas, type Impuesto, type MesAAAAMM, type UsoMes } from "./finanzas";

// Lectura y escritura de las finanzas contra Supabase (misma sesión de administrador que lib/admin/base.ts:
// la seguridad por fila deja tocar estas tablas solo a administradores). Nada de acá lanza: todo devuelve
// { ok: true, ... } o { ok: false, error } con un mensaje en castellano para mostrar tal cual.

export type Resultado<T = void> = ({ ok: true } & (T extends void ? object : { datos: T })) | { ok: false; error: string };

const fallo = (e: unknown, accion: string): { ok: false; error: string } => {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied|insufficient/i.test(m)) return { ok: false, error: `No tenés permiso para ${accion}: ingresá como administrador.` };
  if (/relation .* does not exist|schema cache|could not find/i.test(m)) return { ok: false, error: `Todavía falta aplicar la migración de finanzas en la base (${accion}).` };
  if (/Falta configurar Supabase/.test(m)) return { ok: false, error: "Falta configurar la base de datos." };
  if (/fetch|network|Failed/i.test(m)) return { ok: false, error: `No hubo conexión con la base al intentar ${accion}. Probá de nuevo.` };
  return { ok: false, error: `No se pudo ${accion}${m ? `: ${m}` : "."}` };
};

type Respuesta<T> = { data: T | null; error: { message: string } | null };
function comprobar<T>(r: Respuesta<T>): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

const num = (v: unknown) => (v == null ? 0 : Number(v));
const numONull = (v: unknown) => (v == null ? null : Number(v));

// ── Lectura ────────────────────────────────────────────────────────────────────────────────────────
/**
 * Trae todo lo necesario para la serie de `meses` meses que termina en `hastaMes`.
 * `real = false` (demostración, sin sesión de administrador) o sin base configurada → datos de EJEMPLO (`ejemplo: true`).
 */
export async function leerFinanzas(hastaMes: MesAAAAMM, meses = 12, real = true): Promise<Resultado<DatosFinanzas>> {
  if (!esMes(hastaMes)) return { ok: false, error: "El mes no es válido (se espera AAAA-MM)." };
  const cantidad = Math.min(Math.max(1, Math.trunc(meses) || 12), 36);
  if (!real || !hayBaseDeDatos) return { ok: true, datos: finanzasDeEjemplo(hastaMes, cantidad) };
  try {
    const c = supabase();
    const primero = sumarMeses(hastaMes, -(cantidad - 1));
    const desdeFecha = `${primero}-01`;
    const [fijos, imp, cot, cob, usoR, aju, cue] = await Promise.all([
      c.from("costos_fijos").select("*").order("desde"),
      c.from("impuestos").select("*").order("desde"),
      c.from("cotizaciones").select("*").order("mes"),
      c.from("cobros").select("id, cuenta_id, fecha, monto, estado, comision, impuestos").gte("fecha", desdeFecha),
      c.rpc("resumen_uso_ia_mensual", { p_desde: `${desdeFecha}T00:00:00-03:00` }),
      c.from("ajustes").select("comision, cotizacion").eq("id", 1).maybeSingle(),
      c.from("cuentas").select("id, grupo:perfil->>grupo"),
    ]);
    const filas = <T>(r: Respuesta<T[]>) => (comprobar(r) ?? []) as T[];
    type F = Record<string, unknown>;

    const grupos: Record<string, string> = {};
    for (const x of filas<F>(cue as Respuesta<F[]>)) if (x.grupo) grupos[x.id as string] = x.grupo as string;

    const ajustes = comprobar(aju as Respuesta<F>) as F | null;
    const cotActual = numONull(ajustes?.cotizacion);
    const datos: DatosFinanzas = {
      costosFijos: filas<F>(fijos as Respuesta<F[]>).map((x) => ({
        id: x.id as string,
        concepto: x.concepto as string,
        monto: num(x.monto),
        moneda: x.moneda as CostoFijo["moneda"],
        desde: x.desde as string,
        hasta: (x.hasta as string | null) ?? null,
        nota: (x.nota as string | null) ?? null,
      })),
      impuestos: filas<F>(imp as Respuesta<F[]>).map((x) => ({
        id: x.id as string,
        concepto: x.concepto as string,
        porcentaje: num(x.porcentaje),
        desde: x.desde as string,
        hasta: (x.hasta as string | null) ?? null,
        nota: (x.nota as string | null) ?? null,
      })),
      cotizaciones: filas<F>(cot as Respuesta<F[]>).map((x) => ({ mes: x.mes as string, pesosPorUsd: num(x.pesos_por_usd), tipo: (x.tipo as string) ?? "tarjeta" })),
      cobros: filas<F>(cob as Respuesta<F[]>).map((x) => ({
        id: x.id as string,
        cuentaId: x.cuenta_id as string,
        grupo: grupos[x.cuenta_id as string] ?? null,
        mes: String(x.fecha).slice(0, 7),
        monto: num(x.monto),
        comision: numONull(x.comision),
        impuestos: numONull(x.impuestos),
        estado: x.estado as CobroFin["estado"],
      })),
      uso: filas<F>(usoR as Respuesta<F[]>).map(
        (x): UsoMes => ({ mes: x.mes as string, cuentaId: x.cuenta_id as string, categoria: x.categoria as string, costoUsd: num(x.costo_usd), enPrueba: x.en_prueba === true }),
      ),
      comisionPct: num(ajustes?.comision),
      cotizacionActual: cotActual && cotActual > 0 ? cotActual : null,
      grupos,
    };
    return { ok: true, datos };
  } catch (e) {
    return fallo(e, "leer las finanzas");
  }
}

// ── Escritura ──────────────────────────────────────────────────────────────────────────────────────
const textoOk = (t: string) => t.trim().length > 0 && t.length <= 120;
const mesOpc = (m?: string | null) => m == null || m === "" || esMes(m);

async function ejecutar(accion: string, f: () => PromiseLike<{ error: { message: string } | null }>): Promise<Resultado> {
  if (!hayBaseDeDatos) return { ok: false, error: "Falta configurar la base de datos: en la demostración no se guarda." };
  try {
    const r = await f();
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  } catch (e) {
    return fallo(e, accion);
  }
}

export function guardarCostoFijo(x: CostoFijo): Promise<Resultado> {
  if (!textoOk(x.concepto)) return Promise.resolve({ ok: false, error: "Poné un concepto (hasta 120 letras)." });
  if (!(x.monto >= 0) || !Number.isFinite(x.monto)) return Promise.resolve({ ok: false, error: "El monto tiene que ser un número de cero o más." });
  if (x.moneda !== "USD" && x.moneda !== "ARS") return Promise.resolve({ ok: false, error: "La moneda es USD o ARS." });
  if (!esMes(x.desde) || !mesOpc(x.hasta)) return Promise.resolve({ ok: false, error: "Los meses se escriben AAAA-MM, por ejemplo 2026-10." });
  if (x.hasta && x.hasta < x.desde) return Promise.resolve({ ok: false, error: "El mes final no puede ser anterior al inicial." });
  const fila = { concepto: x.concepto.trim(), monto: x.monto, moneda: x.moneda, desde: x.desde, hasta: x.hasta || null, nota: x.nota || null };
  return ejecutar("guardar el costo fijo", () => {
    const t = supabase().from("costos_fijos");
    return x.id ? t.update(fila).eq("id", x.id) : t.insert(fila);
  });
}

export function borrarCostoFijo(id: string): Promise<Resultado> {
  return ejecutar("borrar el costo fijo", () => supabase().from("costos_fijos").delete().eq("id", id));
}

export function guardarImpuesto(x: Impuesto): Promise<Resultado> {
  if (!textoOk(x.concepto)) return Promise.resolve({ ok: false, error: "Poné un concepto (hasta 120 letras)." });
  if (!(x.porcentaje >= 0 && x.porcentaje <= 100)) return Promise.resolve({ ok: false, error: "El porcentaje va de 0 a 100." });
  if (!esMes(x.desde) || !mesOpc(x.hasta)) return Promise.resolve({ ok: false, error: "Los meses se escriben AAAA-MM, por ejemplo 2026-10." });
  if (x.hasta && x.hasta < x.desde) return Promise.resolve({ ok: false, error: "El mes final no puede ser anterior al inicial." });
  const fila = { concepto: x.concepto.trim(), porcentaje: x.porcentaje, desde: x.desde, hasta: x.hasta || null, nota: x.nota || null };
  return ejecutar("guardar el impuesto", () => {
    const t = supabase().from("impuestos");
    return x.id ? t.update(fila).eq("id", x.id) : t.insert(fila);
  });
}

export function borrarImpuesto(id: string): Promise<Resultado> {
  return ejecutar("borrar el impuesto", () => supabase().from("impuestos").delete().eq("id", id));
}

/** Una cotización por mes: si ya existe, la reemplaza. */
export function guardarCotizacion(mes: MesAAAAMM, pesosPorUsd: number, tipo = "tarjeta"): Promise<Resultado> {
  if (!esMes(mes)) return Promise.resolve({ ok: false, error: "El mes se escribe AAAA-MM, por ejemplo 2026-10." });
  if (!(pesosPorUsd > 0) || !Number.isFinite(pesosPorUsd)) return Promise.resolve({ ok: false, error: "El dólar tiene que ser mayor que cero." });
  return ejecutar("guardar la cotización", () => supabase().from("cotizaciones").upsert({ mes, pesos_por_usd: pesosPorUsd, tipo }));
}

/** Carga a mano la comisión, los impuestos y el neto reales de un cobro que ya existe (null = volver a estimar). */
export function guardarCobroFinanzas(cobroId: string, v: { comision: number | null; impuestos: number | null; neto: number | null }): Promise<Resultado> {
  for (const n of [v.comision, v.impuestos, v.neto]) {
    if (n != null && !Number.isFinite(n)) return Promise.resolve({ ok: false, error: "Los importes tienen que ser números." });
  }
  if ((v.comision ?? 0) < 0 || (v.impuestos ?? 0) < 0) return Promise.resolve({ ok: false, error: "La comisión y los impuestos no pueden ser negativos." });
  return ejecutar("guardar los datos del cobro", () =>
    supabase().from("cobros").update({ comision: v.comision, impuestos: v.impuestos, neto: v.neto }).eq("id", cobroId),
  );
}

// ── Datos de ejemplo (demostración) ────────────────────────────────────────────────────────────────
/** Inventados pero coherentes: 3 clientes + 1 agencia Multimarcas (2 marcas), una cuenta en prueba y costos típicos. */
export function finanzasDeEjemplo(hastaMes: MesAAAAMM, cantidad = 12): DatosFinanzas {
  const lista = mesesEntre(sumarMeses(hastaMes, -(cantidad - 1)), hastaMes);
  const primero = lista[0];
  const cobros: CobroFin[] = [];
  const uso: UsoMes[] = [];
  lista.forEach((mes, i) => {
    // Los clientes se van sumando de a poco para que la serie tenga forma.
    const clientes: [string, number, string | null][] = [["ana", 45000, null], ["bruno", 45000, null], ["agencia-1", 45000, "agencia-1"], ["agencia-2", 45000, "agencia-1"], ["carla", 60000, null]];
    clientes.slice(0, Math.min(clientes.length, 2 + Math.floor(i / 3))).forEach(([cuentaId, monto, grupo]) => {
      cobros.push({ cuentaId, grupo, mes, monto, estado: "pagado", comision: cuentaId === "ana" ? Math.round(monto * 0.045) : null });
      uso.push({ mes, cuentaId, categoria: "texto", costoUsd: 0.4 + (i % 4) * 0.1, enPrueba: false }, { mes, cuentaId, categoria: "foto", costoUsd: 1.2, enPrueba: false });
    });
    cobros.push({ cuentaId: "mora", grupo: null, mes, monto: 45000, estado: "vencido" });
    uso.push({ mes, cuentaId: "prueba-1", categoria: "texto", costoUsd: 0.3, enPrueba: true }, { mes, cuentaId: "prueba-1", categoria: "foto", costoUsd: 0.8, enPrueba: true });
  });
  return {
    ejemplo: true,
    costosFijos: [
      { concepto: "Cuota del monotributo", monto: 68000, moneda: "ARS", desde: primero },
      { concepto: "Vercel", monto: 20, moneda: "USD", desde: primero },
      { concepto: "Supabase", monto: 25, moneda: "USD", desde: primero },
      { concepto: "Dominio", monto: 15000, moneda: "ARS", desde: primero },
    ],
    impuestos: [{ concepto: "Ingresos Brutos", porcentaje: 3, desde: primero }],
    cotizaciones: lista.filter((_, i) => i % 2 === 0 || i === lista.length - 1).map((mes, i) => ({ mes, pesosPorUsd: 1200 + i * 25, tipo: "tarjeta" })),
    cobros,
    uso,
    comisionPct: 5,
    cotizacionActual: 1300,
    grupos: { "agencia-1": "agencia-1", "agencia-2": "agencia-1" },
  };
}
