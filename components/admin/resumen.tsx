"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdmin } from "@/components/admin/usar-admin";
import { Dato, EtiquetaRentabilidad, haceCuanto } from "@/components/admin/comun";
import { CAMPO, Encabezado, Tarjeta } from "@/components/ui";
import { dolares, NOMBRE_PLAN, nombreMes, pesos, type Rentabilidad } from "@/lib/admin/metricas";
import { PLANES, type Plan } from "@/lib/tipos";

const ORDEN: Record<Rentabilidad, number> = { perdida: 0, ajustar: 1, "sin-datos": 2, rentable: 3, suspendida: 4 };

function numero(valor: string) {
  const limpio = valor.replace(/\./g, "").replace(",", ".").trim();
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

type UsoAdmin = ReturnType<typeof useAdmin>;

function Ajustes({ ajustes, guardarAjustes }: Pick<UsoAdmin, "ajustes" | "guardarAjustes">) {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Cómo calculo la rentabilidad</h2>
      <p className="mt-1 max-w-2xl text-sm text-suave">
        Cargá lo que cobrás por cada plan y el dólar que usás. Con eso se estima, cliente por cliente, cuánto te deja cada mes.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(PLANES) as Plan[]).map((plan) => (
          <label key={plan} className="block text-sm font-medium">
            Precio del plan {PLANES[plan].nombre} (por mes, en pesos)
            <input
              inputMode="numeric"
              defaultValue={ajustes.precios[plan] ?? ""}
              onBlur={(e) => guardarAjustes({ precios: { ...ajustes.precios, [plan]: numero(e.target.value) } })}
              placeholder="Ej.: 25000"
              className={`${CAMPO} mt-1.5`}
            />
          </label>
        ))}
        <label className="block text-sm font-medium">
          Pesos por dólar
          <input
            inputMode="decimal"
            defaultValue={ajustes.cotizacion ?? ""}
            onBlur={(e) => guardarAjustes({ cotizacion: numero(e.target.value) })}
            placeholder="Ej.: 1200"
            className={`${CAMPO} mt-1.5`}
          />
        </label>
        <label className="block text-sm font-medium">
          Comisión de la pasarela de pago (%)
          <input
            inputMode="decimal"
            defaultValue={ajustes.comision}
            onBlur={(e) => guardarAjustes({ comision: numero(e.target.value) ?? 0 })}
            className={`${CAMPO} mt-1.5`}
          />
        </label>
        <label className="block text-sm font-medium">
          Margen mínimo para estar tranquilo (%)
          <input
            inputMode="decimal"
            defaultValue={ajustes.margenMinimo}
            onBlur={(e) => guardarAjustes({ margenMinimo: numero(e.target.value) ?? 60 })}
            className={`${CAMPO} mt-1.5`}
          />
        </label>
      </div>
    </Tarjeta>
  );
}

export function Resumen() {
  const { listo, mes, clientes, ajustes, guardarAjustes } = useAdmin();
  const [verAjustes, setVerAjustes] = useState(false);

  if (!listo) return <p className="text-suave">Cargando…</p>;

  const activos = clientes.filter((c) => c.estado === "activa");
  const suspendidos = clientes.length - activos.length;
  const ingreso = activos.every((c) => c.ingreso != null) ? activos.reduce((s, c) => s + (c.ingreso ?? 0), 0) : null;
  const usd = activos.reduce((s, c) => s + c.consumo.usd, 0);
  const costo =
    ajustes.cotizacion != null && ingreso != null
      ? usd * ajustes.cotizacion + (ingreso * ajustes.comision) / 100
      : null;
  const margen = ingreso != null && costo != null ? ingreso - costo : null;
  const atencion = clientes.filter((c) => c.rentabilidad === "perdida" || c.rentabilidad === "ajustar").length;
  const frios = activos.filter((c) => c.diasSinActividad != null && c.diasSinActividad >= 14).length;
  const faltaConfigurar = ingreso == null || ajustes.cotizacion == null;

  const lista = [...clientes].sort(
    (a, b) => ORDEN[a.rentabilidad] - ORDEN[b.rentabilidad] || a.estudio.nombre.localeCompare(b.estudio.nombre),
  );

  return (
    <div className="flex flex-col gap-8">
      <Encabezado
        titulo="Tus clientes"
        descripcion={`Cómo viene ${nombreMes(mes)}: quién paga, cuánto consume cada cuenta y a quién conviene prestarle atención.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Clientes activos" valor={String(activos.length)} nota={suspendidos ? `${suspendidos} de baja` : "Ninguno de baja"} />
        <Dato titulo="Ingreso del mes" valor={pesos(ingreso)} nota={ingreso == null ? "Cargá los precios de los planes" : "Suma de los planes activos"} />
        <Dato
          titulo="Consumo de IA (estimado)"
          valor={dolares(usd)}
          nota={ajustes.cotizacion != null ? `${pesos(usd * ajustes.cotizacion)} al dólar cargado` : "Cargá el dólar para verlo en pesos"}
        />
        <Dato
          titulo="Te queda"
          valor={pesos(margen)}
          nota={margen != null && ingreso ? `${Math.round((margen / ingreso) * 100)}% del ingreso` : "Falta cargar precios y dólar"}
        />
      </div>

      {(atencion > 0 || frios > 0) && (
        <div role="status" className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-400/10 dark:text-amber-100">
          {atencion > 0 && <p><strong>{atencion}</strong> {atencion === 1 ? "cliente deja" : "clientes dejan"} poco margen o pérdida: mirá la tabla.</p>}
          {frios > 0 && <p><strong>{frios}</strong> {frios === 1 ? "cliente lleva" : "clientes llevan"} 14 días o más sin actividad: puede estar por darse de baja.</p>}
        </div>
      )}

      <Tarjeta className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-linea text-xs text-suave">
              <tr>
                {["Cliente", "Plan", "Piezas del mes", "Consumo IA", "Ingreso", "Margen", "Actividad", "Estado", ""].map((t) => (
                  <th key={t} className="px-4 py-3 font-medium">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.estudio.id} className={`border-b border-linea last:border-0 ${c.estado === "suspendida" ? "opacity-60" : ""}`}>
                  <td className="px-4 py-3.5">
                    <Link href={`/admin/clientes/${c.estudio.slug}`} className="font-semibold hover:underline">
                      {c.estudio.nombre}
                    </Link>
                    <p className="text-xs text-suave">{c.estudio.rubro || c.estudio.bajada}</p>
                  </td>
                  <td className="px-4 py-3.5">{NOMBRE_PLAN(c.estudio.plan)}</td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {c.consumo.piezas}
                    {c.porRevisar > 0 && <span className="ml-2 text-xs text-suave">{c.porRevisar} por revisar</span>}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">{dolares(c.consumo.usd)}</td>
                  <td className="px-4 py-3.5 tabular-nums">{pesos(c.ingreso)}</td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {c.margen != null ? `${pesos(c.margen)} · ${Math.round(c.margenPct ?? 0)}%` : "—"}
                  </td>
                  <td className="px-4 py-3.5 text-suave">{haceCuanto(c.diasSinActividad)}</td>
                  <td className="px-4 py-3.5"><EtiquetaRentabilidad valor={c.rentabilidad} /></td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={`/admin/clientes/${c.estudio.slug}`} className="font-semibold text-coral-profundo hover:underline">
                      Ver
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>

      <p className="text-xs text-suave">
        El consumo de IA es una estimación por cantidad de piezas y cambios pedidos; todavía no se mide el uso real.
        {faltaConfigurar && " Para ver la rentabilidad, cargá los precios y el dólar."}
      </p>

      <div>
        <button
          type="button"
          onClick={() => setVerAjustes((v) => !v)}
          aria-expanded={verAjustes}
          className="inline-flex min-h-10 items-center rounded-xl border border-linea bg-panel px-4 text-sm font-bold hover:bg-realce"
        >
          {verAjustes ? "Ocultar precios y dólar" : "Precios, dólar y margen mínimo"}
        </button>
        {verAjustes && <div className="mt-4"><Ajustes ajustes={ajustes} guardarAjustes={guardarAjustes} /></div>}
      </div>
    </div>
  );
}
