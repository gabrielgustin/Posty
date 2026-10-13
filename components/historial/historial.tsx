"use client";

import { useMemo, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Encabezado, Icono, Tarjeta } from "@/components/ui";
import { descargar } from "@/lib/exportar";
import { FORMATOS, type Accion, type Evento } from "@/lib/tipos";

const ACCIONES: Record<Accion, { verbo: string; icono: string; color: string }> = {
  aprobada: { verbo: "Se aprobó", icono: "check", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200" },
  descartada: { verbo: "Se descartó", icono: "cerrar", color: "bg-stone-200 text-stone-700 dark:bg-stone-400/15 dark:text-stone-300" },
  cambios: { verbo: "Se pidieron cambios en", icono: "rehacer", color: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200" },
  generada: { verbo: "Se generó", icono: "generar", color: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200" },
  publicada: { verbo: "Se publicó", icono: "enviar", color: "bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200" },
  planificada: { verbo: "Se planificó", icono: "calendario", color: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200" },
  editada: { verbo: "Se editó", icono: "editar", color: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200" },
  descargada: { verbo: "Se descargó", icono: "entrega", color: "bg-realce text-suave" },
  reprogramada: { verbo: "Se reprogramó", icono: "calendario", color: "bg-realce text-suave" },
};

const FILTROS: { clave: string; nombre: string; acciones: Accion[] | null }[] = [
  { clave: "todo", nombre: "Todo", acciones: null },
  { clave: "aprobadas", nombre: "Aprobadas", acciones: ["aprobada"] },
  { clave: "publicadas", nombre: "Publicadas", acciones: ["publicada"] },
  { clave: "descartadas", nombre: "Descartadas", acciones: ["descartada"] },
  { clave: "cambios", nombre: "Cambios", acciones: ["cambios", "editada"] },
  { clave: "otros", nombre: "Otros movimientos", acciones: ["generada", "planificada", "descargada", "reprogramada"] },
];

const diaDe = (iso: string) => new Date(iso).toLocaleDateString("sv");

function tituloDia(dia: string) {
  const texto = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(dia + "T12:00:00"),
  );
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const horaDe = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function aCSV(eventos: Evento[]) {
  const celda = (valor: string) => `"${valor.replace(/"/g, '""')}"`;
  const filas = eventos.map((e) =>
    [diaDe(e.fecha), horaDe(e.fecha), ACCIONES[e.accion].verbo, FORMATOS[e.formato], e.tema, e.detalle ?? ""].map(celda).join(";"),
  );
  // El BOM inicial hace que Excel lea bien las tildes.
  return "﻿" + ["Fecha;Hora;Movimiento;Formato;Tema;Detalle", ...filas].join("\r\n");
}

export function Historial() {
  const { listo, estudio, historial } = useEstudio();
  const [filtro, setFiltro] = useState("todo");

  const ordenado = useMemo(() => [...historial].sort((a, b) => b.fecha.localeCompare(a.fecha)), [historial]);
  if (!listo || !estudio) return null;

  const acciones = FILTROS.find((f) => f.clave === filtro)!.acciones;
  const visibles = acciones ? ordenado.filter((e) => acciones.includes(e.accion)) : ordenado;
  const dias = new Map<string, Evento[]>();
  for (const e of visibles) dias.set(diaDe(e.fecha), [...(dias.get(diaDe(e.fecha)) ?? []), e]);
  const contar = (accion: Accion) => historial.filter((e) => e.accion === accion).length;

  return (
    <>
      <Encabezado
        titulo="Historial"
        descripcion="El registro de todo lo que pasó con cada pieza: qué se aprobó, qué se publicó, qué se descartó y cuándo."
      >
        {historial.length > 0 && (
          <Boton
            onClick={() =>
              descargar(new Blob([aCSV(visibles)], { type: "text/csv;charset=utf-8" }), `${estudio.slug}-historial.csv`)
            }
          >
            <Icono nombre="entrega" className="size-4" />
            Descargar planilla
          </Boton>
        )}
      </Encabezado>

      <dl className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        {(
          [
            ["aprobada", "Aprobadas"],
            ["publicada", "Publicadas"],
            ["descartada", "Descartadas"],
          ] as [Accion, string][]
        ).map(([accion, nombre]) => (
          <div key={accion} className="rounded-2xl border border-linea bg-panel px-3 py-3 sm:px-4 sm:py-3.5">
            <dt className="truncate text-[11px] text-suave sm:text-xs">{nombre}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{contar(accion)}</dd>
          </div>
        ))}
      </dl>

      <div className="sin-barra mb-5 flex gap-2 overflow-x-auto">
        {FILTROS.map((f) => (
          <button
            key={f.clave}
            type="button"
            aria-pressed={filtro === f.clave}
            onClick={() => setFiltro(f.clave)}
            className={`min-h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium transition ${
              filtro === f.clave ? "border-tinta bg-tinta text-fondo" : "border-linea bg-panel text-suave hover:text-tinta"
            }`}
          >
            {f.nombre}
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-linea px-6 py-14 text-center text-sm text-suave">
          Todavía no hay movimientos por acá.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {[...dias].map(([dia, eventos]) => (
            <section key={dia}>
              <h2 className="mb-3 text-sm font-semibold">{tituloDia(dia)}</h2>
              <Tarjeta className="divide-y divide-linea">
                {eventos.map((e) => (
                  <div key={e.id} className="flex items-start gap-3.5 px-4 py-3.5 md:px-5">
                    <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${ACCIONES[e.accion].color}`}>
                      <Icono nombre={ACCIONES[e.accion].icono} className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="leading-snug">
                        {ACCIONES[e.accion].verbo} <strong className="font-semibold">{e.tema}</strong>
                      </p>
                      {e.detalle && <p className="mt-1 text-suave">{e.accion === "cambios" || e.accion === "descartada" ? `“${e.detalle}”` : e.detalle}</p>}
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-suave">
                        <Icono nombre={e.formato} className="size-3.5" />
                        {FORMATOS[e.formato]}
                      </p>
                    </div>
                    <time dateTime={e.fecha} className="shrink-0 text-xs tabular-nums text-suave">
                      {horaDe(e.fecha)}
                    </time>
                  </div>
                ))}
              </Tarjeta>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
