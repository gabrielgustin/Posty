"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDatos } from "@/components/proveedor-datos";
import { Boton, Encabezado, Tarjeta } from "@/components/ui";
import {
  calcularMes,
  calcularPorCliente,
  puntoEquilibrio,
  serieMeses,
  sumarMeses,
  type DatosFinanzas,
  type FilaMes,
  type MesAAAAMM,
} from "@/lib/admin/finanzas";
import { leerFinanzas } from "@/lib/admin/finanzas-base";
import { EditorCostosFijos, EditorDolar, EditorImpuestos, SeccionPlegable, type Seccion } from "@/components/admin/finanzas-editores";
import { nombreMesFin, pesosFin, porcentaje } from "@/components/admin/finanzas-formato";

function mesDeHoy(): MesAAAAMM {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function TarjetaFin({ titulo, valor, nota, destacada, tono, children }: { titulo: string; valor: string; nota?: string; destacada?: boolean; tono?: "bien" | "mal"; children?: React.ReactNode }) {
  const color = tono === "bien" ? "text-emerald-800 dark:text-emerald-300" : tono === "mal" ? "text-red-800 dark:text-red-300" : "";
  const borde = tono === "bien" ? "border-emerald-500" : tono === "mal" ? "border-red-500" : "border-linea";
  return (
    <div className={`min-w-0 rounded-2xl border bg-panel p-5 ${borde} ${destacada ? "border-2 sm:col-span-2" : ""}`}>
      <p className="text-sm text-suave">{titulo}</p>
      <p className={`mt-2 break-words font-titulo font-bold tracking-tight tabular-nums ${destacada ? "text-3xl" : "text-2xl"} ${color}`}>{valor}</p>
      {nota && <p className="mt-1 text-xs text-suave">{nota}</p>}
      {children}
    </div>
  );
}

function Desplegable({ resumen, items }: { resumen: string; items: { concepto: string; monto: number }[] }) {
  if (items.length === 0) return null;
  return (
    <details className="mt-2 text-xs text-suave">
      <summary className="inline-flex min-h-10 cursor-pointer items-center underline underline-offset-4">{resumen}</summary>
      <ul className="mt-1 space-y-1">
        {items.map((d, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-3">
            <span className="min-w-0 break-words">{d.concepto}</span>
            <span className="tabular-nums">{pesosFin(d.monto)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

const TH = "whitespace-nowrap px-3 py-2.5 text-right font-semibold first:text-left";
const TD = "whitespace-nowrap px-3 py-2.5 text-right tabular-nums first:text-left";

function colorGanancia(n: number) {
  return n < 0 ? "text-red-800 dark:text-red-300" : "text-emerald-800 dark:text-emerald-300";
}

function TablaMeses({ filas, elegido, alElegir }: { filas: FilaMes[]; elegido: MesAAAAMM; alElegir: (m: MesAAAAMM) => void }) {
  const hayEstimada = filas.some((f) => f.cotizacionEstimada);
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Últimos 12 meses</h2>
      <div className="-mx-1 mt-3 overflow-x-auto px-1" tabIndex={0} aria-label="Tabla de los últimos 12 meses, se desliza hacia los costados">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <thead className="border-b border-linea text-xs text-suave">
            <tr>
              <th className={TH}>Mes</th>
              <th className={TH}>Ingresos</th>
              <th className={TH}>Comisión</th>
              <th className={TH}>Impuestos</th>
              <th className={TH}>IA</th>
              <th className={TH}>Fijos</th>
              <th className={TH}>Ganancia neta</th>
              <th className={TH}>Margen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {[...filas].reverse().map((f) => (
              <tr key={f.mes} className={f.mes === elegido ? "bg-realce font-semibold" : ""} aria-current={f.mes === elegido ? "true" : undefined}>
                <td className={TD}>
                  <button type="button" onClick={() => alElegir(f.mes)} className="min-h-10 underline-offset-4 hover:underline">
                    {nombreMesFin(f.mes, true)}
                    {f.cotizacionEstimada && <span title="Dólar estimado">*</span>}
                  </button>
                </td>
                <td className={TD}>{pesosFin(f.ingresos)}</td>
                <td className={TD}>{pesosFin(f.comision)}</td>
                <td className={TD}>{pesosFin(f.impuestos)}</td>
                <td className={TD}>{pesosFin(f.costoIa)}</td>
                <td className={TD}>{pesosFin(f.costosFijos)}</td>
                <td className={`${TD} ${colorGanancia(f.gananciaNeta)}`}>{pesosFin(f.gananciaNeta)}</td>
                <td className={TD}>{porcentaje(f.margenNeto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-suave">
        “IA” suma pagantes y pruebas, en pesos.{hayEstimada && " * El dólar de ese mes es estimado: no lo cargaste."} Tocá un mes para verlo arriba.
      </p>
    </Tarjeta>
  );
}

export function Finanzas() {
  const { listo, real } = useDatos();
  const [mes, setMes] = useState<MesAAAAMM>(mesDeHoy);
  const [datos, setDatos] = useState<DatosFinanzas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<Seccion | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!listo) return;
    let vivo = true;
    void leerFinanzas(mes, 12, real).then((r) => {
      if (!vivo) return;
      if (r.ok) {
        setDatos(r.datos);
        setError(null);
      } else {
        // Sin base lista: mostramos la versión de ejemplo con el motivo a la vista.
        setError(r.error);
        void leerFinanzas(mes, 12, false).then((e) => vivo && e.ok && setDatos(e.datos));
      }
    });
    return () => {
      vivo = false;
    };
  }, [listo, real, mes, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const calculo = useMemo(() => {
    if (!datos || !mes) return null;
    try {
      return {
        fila: calcularMes(datos, mes),
        clientes: calcularPorCliente(datos, mes),
        equilibrio: puntoEquilibrio(datos, mes),
        serie: serieMeses(datos, mes, 12),
      };
    } catch (e) {
      return { falla: e instanceof Error ? e.message : "No se pudo calcular." };
    }
  }, [datos, mes]);

  if (!listo) return <p className="text-suave">Cargando…</p>;

  const esEjemplo = datos?.ejemplo === true;
  const puedeGuardar = real && !esEjemplo && !error;
  const irAlDolar = () => {
    setAbierta("dolar");
    setTimeout(() => document.getElementById("editor-dolar")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const ok = calculo && !("falla" in calculo) ? calculo : null;
  const f = ok?.fila;

  return (
    <div className="space-y-6">
      <Encabezado titulo="Finanzas" descripcion="Cuánto te queda de verdad cada mes, después de comisiones, impuestos, IA y costos fijos.">
        <div className="flex flex-wrap items-center gap-2">
          <Boton variante="secundario" aria-label="Mes anterior" onClick={() => setMes(sumarMeses(mes, -1))} className="min-w-10">‹</Boton>
          <span className="min-w-36 text-center font-titulo text-base font-bold">{nombreMesFin(mes).replace(/^./, (l) => l.toUpperCase())}</span>
          <Boton variante="secundario" aria-label="Mes siguiente" onClick={() => setMes(sumarMeses(mes, 1))} className="min-w-10">›</Boton>
          {mes !== mesDeHoy() && <Boton variante="sutil" onClick={() => setMes(mesDeHoy())}>Este mes</Boton>}
        </div>
      </Encabezado>

      {esEjemplo && (
        <p role="status" className="rounded-xl border border-amber-400 bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          Estás viendo datos de ejemplo.{error ? ` ${error}` : " No son tus números reales."}
        </p>
      )}
      {!esEjemplo && error && (
        <p role="alert" className="rounded-xl border border-red-400 bg-red-100 px-4 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">{error}</p>
      )}
      {f?.cotizacionEstimada && f.cotizacion != null && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400 bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          <span className="min-w-0 flex-1 basis-60">
            No cargaste el dólar de este mes: usamos un valor estimado ({pesosFin(f.cotizacion)} por dólar).
          </span>
          <Boton variante="secundario" onClick={irAlDolar}>Cargar el dólar</Boton>
        </div>
      )}
      {calculo && "falla" in calculo && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400 bg-red-100 px-4 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">
          <span className="min-w-0 flex-1 basis-60">{calculo.falla}</span>
          <Boton variante="secundario" onClick={irAlDolar}>Cargar el dólar</Boton>
        </div>
      )}
      {!datos && !error && <p className="text-suave">Calculando…</p>}

      {ok && f && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TarjetaFin
              destacada
              titulo="Ganancia neta"
              valor={pesosFin(f.gananciaNeta)}
              tono={f.gananciaNeta > 0 ? "bien" : f.gananciaNeta < 0 ? "mal" : undefined}
              nota={f.margenNeto == null ? "Margen: sin cobros este mes" : `Margen: ${porcentaje(f.margenNeto)} de lo cobrado`}
            />
            <TarjetaFin
              titulo="Punto de equilibrio"
              valor={ok.equilibrio.clientesNecesarios != null ? `${ok.equilibrio.clientesNecesarios} clientes` : "—"}
              nota={
                ok.equilibrio.clientesNecesarios != null
                  ? `Con ${ok.equilibrio.clientesNecesarios} clientes que pagan cubrís tus costos fijos (hoy pagan ${ok.equilibrio.clientesPagan}; cada uno te deja ${pesosFin(ok.equilibrio.aporteMedio)} antes de los fijos).`
                  : ok.equilibrio.clientesPagan === 0
                    ? "No se puede calcular: este mes no hay clientes que hayan pagado."
                    : "No se puede calcular: lo que deja cada cliente no alcanza ni para cubrir comisión, impuestos e IA."
              }
            />
            <TarjetaFin titulo="Ingreso cobrado" valor={pesosFin(f.ingresos)} nota={`${f.clientesPagan} ${f.clientesPagan === 1 ? "cliente pagó" : "clientes pagaron"}; los cobros vencidos no suman.`} />
            <TarjetaFin titulo="Comisión de cobro" valor={pesosFin(f.comision)} nota="Lo que se queda la pasarela de pago." />
            <TarjetaFin titulo="Impuestos" valor={pesosFin(f.impuestos)} nota="Porcentajes vigentes sobre lo cobrado.">
              <Desplegable resumen="Ver detalle" items={f.detalleImpuestos} />
            </TarjetaFin>
            <TarjetaFin titulo="IA (clientes que pagan)" valor={pesosFin(f.costoIaPagantes)} nota={f.cotizacion != null ? `Gasto en dólares × ${pesosFin(f.cotizacion)}${f.cotizacionEstimada ? " (estimado)" : ""}.` : "Sin gasto de IA este mes."} />
            <TarjetaFin titulo="Costo de pruebas" valor={pesosFin(f.costoPruebas)} nota="IA gastada en cuentas de prueba: es lo que cuesta conseguir clientes." />
            <TarjetaFin titulo="Costos fijos" valor={pesosFin(f.costosFijos)} nota="Monotributo, servicios y demás.">
              <Desplegable resumen="Ver detalle" items={f.detalleFijos} />
            </TarjetaFin>
          </div>

          <TablaMeses filas={ok.serie} elegido={mes} alElegir={setMes} />

          <Tarjeta className="p-5 md:p-6">
            <h2 className="text-lg font-semibold tracking-tight">Ganancia por cliente · {nombreMesFin(mes)}</h2>
            {ok.clientes.length === 0 ? (
              <p className="mt-2 text-sm text-suave">Este mes no hay clientes que hayan pagado.</p>
            ) : (
              <>
                <div className="-mx-1 mt-3 overflow-x-auto px-1" tabIndex={0} aria-label="Ganancia por cliente, se desliza hacia los costados">
                  <table className="w-full min-w-[44rem] border-collapse text-sm">
                    <thead className="border-b border-linea text-xs text-suave">
                      <tr>
                        <th className={TH}>Cliente</th>
                        <th className={TH}>Ingresos</th>
                        <th className={TH}>Comisión</th>
                        <th className={TH}>Impuestos</th>
                        <th className={TH}>IA</th>
                        <th className={TH}>Fijo asignado</th>
                        <th className={TH}>Ganancia neta</th>
                        <th className={TH}>Margen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-linea">
                      {ok.clientes.map((c) => (
                        <tr key={c.clave}>
                          <td className={`${TD} font-semibold`}>
                          <Link href={`/admin/clientes/${c.clave}`} className="underline-offset-2 hover:underline">
                            {c.clave}
                          </Link>
                        </td>
                          <td className={TD}>{pesosFin(c.ingresos)}</td>
                          <td className={TD}>{pesosFin(c.comision)}</td>
                          <td className={TD}>{pesosFin(c.impuestos)}</td>
                          <td className={TD}>{pesosFin(c.costoIa)}</td>
                          <td className={TD}>{pesosFin(c.costoFijoAsignado)}</td>
                          <td className={`${TD} ${colorGanancia(c.gananciaNeta)}`}>{pesosFin(c.gananciaNeta)}</td>
                          <td className={TD}>{porcentaje(c.margenNeto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {ok.clientes.reduce((s, c) => s + c.gananciaNeta, 0) < f.gananciaNeta - 1 && (
                  <p className="mt-3 rounded-xl bg-realce px-3 py-2 text-xs text-suave">
                    La suma por cliente da menos que la ganancia total: hay cuentas que usaron IA este mes pero no pagaron, y ese gasto no se reparte acá.
                  </p>
                )}
              </>
            )}
          </Tarjeta>
        </>
      )}

      {datos && (
        <div className="space-y-3">
          <SeccionPlegable id="fijos" titulo="Costos fijos" ayuda="Lo que pagás todos los meses pase lo que pase." abierta={abierta === "fijos"} alAlternar={setAbierta}>
            <EditorCostosFijos datos={datos} puedeGuardar={puedeGuardar} recargar={recargar} />
          </SeccionPlegable>
          <SeccionPlegable id="impuestos" titulo="Impuestos" ayuda="Porcentajes que se descuentan de lo que cobrás." abierta={abierta === "impuestos"} alAlternar={setAbierta}>
            <EditorImpuestos datos={datos} puedeGuardar={puedeGuardar} recargar={recargar} />
          </SeccionPlegable>
          <SeccionPlegable id="dolar" titulo="Dólar del mes" ayuda="Se usa para pasar a pesos lo que gastás en IA y en servicios en dólares." abierta={abierta === "dolar"} alAlternar={setAbierta}>
            <EditorDolar datos={datos} puedeGuardar={puedeGuardar} recargar={recargar} mesSugerido={mes} />
          </SeccionPlegable>
        </div>
      )}

      <Tarjeta className="p-5 md:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Cómo calculo la ganancia neta</h2>
        <p className="mt-2 break-words rounded-xl bg-realce px-3 py-2 text-sm font-medium">
          Ganancia neta = ingresos − comisión − impuestos − IA × dólar − costos fijos
        </p>
        <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-suave">
          <li>Ingresos: solo cobros pagados del mes. Los vencidos no suman.</li>
          <li>Comisión: la que registró cada cobro o, si falta, el porcentaje de la pasarela.</li>
          <li>Impuestos: los porcentajes vigentes ese mes, sobre lo cobrado.</li>
          <li>IA: el gasto en dólares de cada cuenta por el dólar del mes (el de tu tarjeta). El de las cuentas de prueba va aparte como costo de pruebas.</li>
          <li>Por cliente: sus ingresos menos su comisión, impuestos e IA, y una parte igual de los costos fijos entre los clientes que pagan. Multimarcas cuenta como uno.</li>
          <li>Punto de equilibrio: costos fijos ÷ lo que te deja en promedio cada cliente antes de los fijos, redondeado hacia arriba.</li>
        </ul>
      </Tarjeta>
    </div>
  );
}
