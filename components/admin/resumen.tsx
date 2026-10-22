"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdmin } from "@/components/admin/usar-admin";
import { Dato, EtiquetaCobro, EtiquetaOrigen, EtiquetaCuenta, Estimado, EtiquetaRentabilidad, haceCuanto } from "@/components/admin/comun";
import { plataformaDeCuenta } from "@/lib/plataforma";
import { CAMPO, Encabezado, Tarjeta } from "@/components/ui";
import { CopiarAMano } from "@/components/confirmacion";
import { Selector } from "@/components/selector";
import { CATEGORIAS_USO, dolares, NOMBRE_CATEGORIA, NOMBRE_PLAN, sumarConsumo, nombreMes, pesos, type Rentabilidad } from "@/lib/admin/metricas";
import { precioCm } from "@/lib/precios";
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
          Multimarcas: por marca, hasta la 6ª (pesos)
          <input
            inputMode="numeric"
            defaultValue={ajustes.cmPorMarca}
            onBlur={(e) => guardarAjustes({ cmPorMarca: numero(e.target.value) ?? ajustes.cmPorMarca })}
            className={`${CAMPO} mt-1.5`}
          />
        </label>
        <label className="block text-sm font-medium">
          Multimarcas: cada marca desde la 7ª (pesos)
          <input
            inputMode="numeric"
            defaultValue={ajustes.cmExtra}
            onBlur={(e) => guardarAjustes({ cmExtra: numero(e.target.value) ?? ajustes.cmExtra })}
            className={`${CAMPO} mt-1.5`}
          />
        </label>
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
      <div className="mt-5 border-t border-linea pt-4">
        <p className="text-sm font-medium">Así queda el plan Multimarcas según las marcas</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <span key={n} className="rounded-full bg-realce px-3 py-1.5 tabular-nums">
              {n} marcas · <strong>{pesos(precioCm(n, ajustes.cmPorMarca, ajustes.cmExtra))}</strong>
            </span>
          ))}
        </div>
      </div>
    </Tarjeta>
  );
}

export function Resumen() {
  const { listo, mes, clientes, ajustes, guardarAjustes } = useAdmin();
  const [verAjustes, setVerAjustes] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "activos" | "baja" | "gratis" | "vencidos" | "pidieron" | "atencion">("todos");
  const [copiado, setCopiado] = useState(false);
  const [emailsAMano, setEmailsAMano] = useState("");

  if (!listo) return <p className="text-suave">Cargando…</p>;

  const activos = clientes.filter((c) => c.estado !== "suspendida");
  const suspendidos = clientes.length - activos.length;
  // Los que están en su mes gratis todavía no pagan: no suman al ingreso, pero su consumo sí es un costo.
  const pagan = activos.filter((c) => !c.prueba);
  const enGratis = activos.filter((c) => c.prueba && c.prueba.fase !== "terminada");
  const porVencer = enGratis.filter((c) => c.prueba?.fase === "por-vencer").sort((a, b) => (a.prueba?.dias ?? 0) - (b.prueba?.dias ?? 0));
  const gratisTerminados = activos.filter((c) => c.prueba?.fase === "terminada");
  const ingreso = pagan.every((c) => c.ingreso != null) ? pagan.reduce((s, c) => s + (c.ingreso ?? 0), 0) : null;
  const consumoTotal = sumarConsumo(activos);
  const usd = consumoTotal.usd;
  const costo =
    ajustes.cotizacion != null && ingreso != null
      ? usd * ajustes.cotizacion + (ingreso * ajustes.comision) / 100
      : null;
  const margen = ingreso != null && costo != null ? ingreso - costo : null;
  const atencion = clientes.filter((c) => c.rentabilidad === "perdida" || c.rentabilidad === "ajustar").length;
  const frios = activos.filter((c) => c.diasSinActividad != null && c.diasSinActividad >= 14).length;
  const faltaConfigurar = ingreso == null || ajustes.cotizacion == null;

  const vencidos = activos.filter((c) => c.cobro === "vencido" && c.prueba?.fase !== "terminada").length;
  const texto = busqueda.trim().toLowerCase();
  const lista = clientes
    .filter((c) => {
      if (filtro === "activos" && c.estado === "suspendida") return false;
      if (filtro === "baja" && c.estado !== "suspendida") return false;
      if (filtro === "gratis" && !c.prueba) return false;
      if (filtro === "vencidos" && c.cobro !== "vencido") return false;
      if (filtro === "pidieron" && !c.estudio.bajaSolicitada) return false;
      if (filtro === "atencion" && c.rentabilidad !== "perdida" && c.rentabilidad !== "ajustar" && c.cobro !== "vencido") return false;
      if (!texto) return true;
      const e = c.estudio;
      return [e.nombre, e.rubro, e.slug, e.contacto.email].some((v) => v.toLowerCase().includes(texto));
    })
    .sort((a, b) => ORDEN[a.rentabilidad] - ORDEN[b.rentabilidad] || a.estudio.nombre.localeCompare(b.estudio.nombre));

  function exportar() {
    const filas = [
      ["Cliente", "Origen", "Cuenta", "Email", "WhatsApp", "Plan", "Estado", "Piezas del mes", "Consumo IA (USD)", "Ingreso (ARS)", "Margen (ARS)", "Cobro", "Mes gratis hasta", "Cliente desde"],
      ...lista.map((c) => [
        c.estudio.nombre,
        plataformaDeCuenta(c.estudio.revendedor).nombre,
        c.estudio.slug,
        c.estudio.contacto.email,
        c.estudio.contacto.whatsapp,
        NOMBRE_PLAN(c.estudio.plan),
        c.estado === "prueba" ? "En prueba" : c.estado === "activa" ? "Activa" : "De baja",
        c.consumo.piezas,
        c.consumo.usd.toFixed(4),
        c.ingreso ?? "",
        c.margen != null ? Math.round(c.margen) : "",
        c.cobro === "vencido" ? "Vencido" : c.cobro === "al-dia" ? "Al día" : c.cobro === "prueba" ? "Mes gratis" : "",
        c.prueba?.hasta ?? "",
        c.desde ?? "",
      ]),
    ];
    const csv = filas.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    enlace.download = `posty-clientes-${filtro}-${mes}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  async function copiarEmails() {
    const emails = [...new Set(lista.map((c) => c.estudio.contacto.email.trim()).filter(Boolean))];
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setEmailsAMano(emails.join(", "));
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {emailsAMano && <CopiarAMano titulo="Copiá los emails" texto={emailsAMano} onCerrar={() => setEmailsAMano("")} />}
      <Encabezado
        titulo="Tus clientes"
        descripcion={`Cómo viene ${nombreMes(mes)}: quién paga, cuánto consume cada cuenta y a quién conviene prestarle atención.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Clientes activos" valor={String(activos.length)} nota={suspendidos ? `${suspendidos} de baja` : "Ninguno de baja"} />
        <Dato titulo="Ingreso del mes" valor={pesos(ingreso)} nota={ingreso == null ? "Cargá los precios de los planes" : enGratis.length > 0 ? `Sin contar ${enGratis.length} en mes gratis` : "Suma de los planes activos"} />
        <Dato
          titulo={consumoTotal.estimadas === 0 ? "Costo de IA del mes" : consumoTotal.estimadas === activos.length ? "Costo de IA del mes (estimado)" : "Costo de IA del mes (en parte estimado)"}
          valor={dolares(usd)}
          nota={`${CATEGORIAS_USO.map((k) => `${NOMBRE_CATEGORIA[k]} ${dolares(consumoTotal.porCategoria[k].usd)}`).join(" · ")}${ajustes.cotizacion != null ? ` · ${pesos(usd * ajustes.cotizacion)} al dólar cargado` : ""}`}
        />
        <Dato
          titulo="Te queda"
          valor={pesos(margen)}
          nota={margen != null && ingreso ? `${Math.round((margen / ingreso) * 100)}% del ingreso` : "Falta cargar precios y dólar"}
        />
      </div>

      {(porVencer.length > 0 || gratisTerminados.length > 0) && (
        <div role="status" className="rounded-2xl border border-sky-300 bg-sky-50 p-4 text-sm text-sky-950 dark:bg-sky-400/10 dark:text-sky-100">
          <p className="font-semibold">Mes gratis: hay que escribirles para coordinar el cobro</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {[...gratisTerminados, ...porVencer].map((c) => (
              <li key={c.estudio.id} className="flex flex-wrap items-center gap-x-3">
                <Link href={`/admin/clientes/${c.estudio.slug}`} className="font-semibold underline underline-offset-4">
                  {c.estudio.nombre}
                </Link>
                <span>
                  {c.prueba?.fase === "terminada"
                    ? `terminó hace ${Math.abs(c.prueba.dias)} ${Math.abs(c.prueba.dias) === 1 ? "día" : "días"}`
                    : c.prueba?.dias === 0
                      ? "termina hoy"
                      : `${c.prueba?.dias === 1 ? "queda 1 día" : `quedan ${c.prueba?.dias} días`} (hasta el ${c.prueba?.hasta.split("-").reverse().join("/")})`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(atencion > 0 || frios > 0 || vencidos > 0) && (
        <div role="status" className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-400/10 dark:text-amber-100">
          {atencion > 0 && <p><strong>{atencion}</strong> {atencion === 1 ? "cliente deja" : "clientes dejan"} poco margen o pérdida: mirá la tabla.</p>}
          {vencidos > 0 && <p><strong>{vencidos}</strong> {vencidos === 1 ? "cliente tiene" : "clientes tienen"} el cobro vencido.</p>}
          {frios > 0 && <p><strong>{frios}</strong> {frios === 1 ? "cliente lleva" : "clientes llevan"} 14 días o más sin actividad: puede estar por darse de baja.</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, rubro, cuenta o email"
          aria-label="Buscar clientes"
          className={`${CAMPO} max-w-sm flex-1`}
        />
        <Selector<typeof filtro>
          valor={filtro}
          onCambio={setFiltro}
          ariaLabel="Filtrar clientes"
          className="w-auto"
          opciones={[
            { valor: "todos", etiqueta: "Todos" },
            { valor: "activos", etiqueta: "Activos" },
            { valor: "baja", etiqueta: "De baja" },
            { valor: "gratis", etiqueta: "En mes gratis" },
            { valor: "vencidos", etiqueta: "Con cobro vencido" },
            { valor: "pidieron", etiqueta: "Pidieron la baja" },
            { valor: "atencion", etiqueta: "Piden atención" },
          ]}
        />
        <button
          type="button"
          onClick={exportar}
          className="inline-flex min-h-10 items-center rounded-xl border border-linea bg-panel px-4 text-sm font-bold hover:bg-realce"
        >
          Descargar planilla ({lista.length}) · CSV
        </button>
        <button
          type="button"
          onClick={copiarEmails}
          className="inline-flex min-h-10 items-center rounded-xl border border-linea bg-panel px-4 text-sm font-bold hover:bg-realce"
        >
          {copiado ? "¡Copiados!" : "Copiar emails"}
        </button>
      </div>

      <Tarjeta className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="border-b border-linea text-xs text-suave">
              <tr>
                {["Cliente", "Origen", "Plan", "Piezas del mes", "Consumo IA", "Ingreso", "Margen", "Cobro", "Actividad", "Estado", ""].map((t) => (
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
                    {c.estado === "prueba" && <span className="mt-1 inline-block"><EtiquetaCuenta estado={c.estado} /></span>}
                    {c.estudio.bajaSolicitada && (
                      <p className="text-xs font-semibold text-red-700 dark:text-red-300">Pidió la baja</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5"><EtiquetaOrigen revendedor={c.estudio.revendedor} /></td>
                  <td className="px-4 py-3.5">{NOMBRE_PLAN(c.estudio.plan)}</td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {c.consumo.piezas}
                    {c.porRevisar > 0 && <span className="ml-2 text-xs text-suave">{c.porRevisar} por revisar</span>}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {dolares(c.consumo.usd)}
                    {!c.consumo.real && <Estimado />}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">{pesos(c.ingreso)}</td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {c.margen != null ? `${pesos(c.margen)} · ${Math.round(c.margenPct ?? 0)}%` : "—"}
                  </td>
                  <td className="px-4 py-3.5"><EtiquetaCobro cobro={c.cobro} proximo={c.proximoCobro} prueba={c.prueba} /></td>
                  <td className="px-4 py-3.5 text-suave">{haceCuanto(c.diasSinActividad)}</td>
                  <td className="px-4 py-3.5"><EtiquetaRentabilidad valor={c.rentabilidad} /></td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={`/admin/clientes/${c.estudio.slug}`} className="font-semibold text-coral-profundo hover:underline">
                      Ver
                    </Link>
                  </td>
                </tr>
              ))}
              {lista.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-suave">
                    No hay clientes que coincidan con la búsqueda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Tarjeta>

      <p className="text-xs text-suave">
        El costo de IA es el gasto real registrado en el mes; las cuentas marcadas como estimado todavía no tienen uso medido y se calculan por cantidad de piezas.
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
