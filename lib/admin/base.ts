import { supabase } from "@/lib/supabase/cliente";
import { usoVacio, CATEGORIAS_USO, type UsoPorCuenta, type UsoReal } from "./metricas";
import { AJUSTES_INICIALES, FICHA_VACIA, type Ajustes, type Cobro, type DatosAdmin, type Ficha } from "./almacen";

// Lo que el dueño de Posty anota (precios, cobros, notas) guardado en la base, en lugar de
// en su navegador. La seguridad por fila deja leer y escribir estas tablas solo a administradores.

function comprobar<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export async function leerAdminDeBase(): Promise<DatosAdmin> {
  const c = supabase();
  const [aju, cob, not] = await Promise.all([
    c.from("ajustes").select("*").eq("id", 1).maybeSingle(),
    c.from("cobros").select("*").order("fecha", { ascending: false }),
    c.from("notas_internas").select("*"),
  ]);
  const fila = comprobar(aju) as Record<string, unknown> | null;
  const ajustes: Ajustes = fila
    ? {
        precios: { ...AJUSTES_INICIALES.precios, ...(fila.precios as Ajustes["precios"]) },
        cotizacion: fila.cotizacion == null ? null : Number(fila.cotizacion),
        comision: Number(fila.comision ?? 0),
        margenMinimo: Number(fila.margen_minimo ?? 60),
        cmPorMarca: Number((fila.precios as Record<string, unknown> | null)?.cmPorMarca ?? AJUSTES_INICIALES.cmPorMarca),
        cmExtra: Number((fila.precios as Record<string, unknown> | null)?.cmExtra ?? AJUSTES_INICIALES.cmExtra),
      }
    : AJUSTES_INICIALES;

  const fichas: Record<string, Ficha> = {};
  for (const n of comprobar(not) as Record<string, unknown>[]) {
    fichas[n.cuenta_id as string] = {
      ...FICHA_VACIA,
      nota: (n.nota as string) ?? "",
      movimientos: (n.movimientos as Ficha["movimientos"]) ?? [],
      desde: (n.desde as string | null) ?? undefined,
    };
  }
  for (const x of comprobar(cob) as Record<string, unknown>[]) {
    const slug = x.cuenta_id as string;
    const ficha = (fichas[slug] ??= { ...FICHA_VACIA });
    ficha.cobros = [
      ...ficha.cobros,
      {
        fecha: x.fecha as string,
        monto: x.monto == null ? null : Number(x.monto),
        referencia: x.referencia as string,
        estado: x.estado as Cobro["estado"],
      },
    ];
  }
  return { ajustes, fichas };
}

export async function guardarAjustesEnBase(a: Ajustes) {
  comprobar(
    await supabase().from("ajustes").upsert({
      id: 1,
      // Los valores del plan Multimarcas van dentro del mismo jsonb: no hace falta una columna nueva.
      precios: { ...a.precios, cmPorMarca: a.cmPorMarca, cmExtra: a.cmExtra },
      cotizacion: a.cotizacion,
      comision: a.comision,
      margen_minimo: a.margenMinimo,
    }),
  );
}

export async function guardarFichaEnBase(slug: string, f: Ficha) {
  comprobar(
    await supabase().from("notas_internas").upsert({
      cuenta_id: slug,
      nota: f.nota,
      movimientos: f.movimientos,
      desde: f.desde ?? null,
      actualizada: new Date().toISOString(),
    }),
  );
}

export async function agregarCobroEnBase(slug: string, c: Cobro) {
  comprobar(
    await supabase().from("cobros").insert({
      cuenta_id: slug,
      fecha: c.fecha,
      monto: c.monto,
      referencia: c.referencia,
      estado: c.estado,
    }),
  );
}

// Gasto real de IA desde `uso_ia`, agrupado por cuenta y categoría (función solo para administración).
function agrupar(filas: Record<string, unknown>[]): UsoPorCuenta {
  const r: UsoPorCuenta = {};
  for (const f of filas) {
    const cat = f.categoria as (typeof CATEGORIAS_USO)[number];
    if (!CATEGORIAS_USO.includes(cat)) continue;
    const cuenta = (r[f.cuenta_id as string] ??= usoVacio());
    cuenta[cat].pedidos += Number(f.pedidos ?? 0);
    cuenta[cat].usd += Number(f.costo_usd ?? 0);
  }
  return r;
}

export async function leerUsoDeBase(ahora: Date = new Date()): Promise<UsoReal> {
  const c = supabase();
  const inicio = (mesesAtras: number) => new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - mesesAtras, 1)).toISOString();
  const desde = (d: string) => c.rpc("resumen_uso_ia", { p_desde: d });
  const [mes, previo, total] = await Promise.all([desde(inicio(0)), desde(inicio(1)), desde("2000-01-01T00:00:00Z")]);
  const mesFilas = comprobar(mes) as Record<string, unknown>[];
  const previoFilas = comprobar(previo) as Record<string, unknown>[];
  const totalFilas = comprobar(total) as Record<string, unknown>[];
  const mesAgr = agrupar(mesFilas);
  const previoAgr = agrupar(previoFilas);
  // El resumen del mes anterior incluye el mes en curso: se resta para quedarse con el mes anterior solo.
  for (const [id, u] of Object.entries(previoAgr)) {
    for (const k of CATEGORIAS_USO) {
      u[k].pedidos = Math.max(0, u[k].pedidos - (mesAgr[id]?.[k].pedidos ?? 0));
      u[k].usd = Math.max(0, u[k].usd - (mesAgr[id]?.[k].usd ?? 0));
    }
  }
  return { mes: mesAgr, anterior: previoAgr, total: agrupar(totalFilas) };
}
