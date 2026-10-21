"use client";

import { useState } from "react";
import { Boton, CAMPO } from "@/components/ui";
import { Selector } from "@/components/selector";
import { esMes, type DatosFinanzas, type MesAAAAMM } from "@/lib/admin/finanzas";
import {
  borrarCostoFijo,
  borrarImpuesto,
  guardarCostoFijo,
  guardarCotizacion,
  guardarImpuesto,
  type Resultado,
} from "@/lib/admin/finanzas-base";
import { leerNumero, nombreMesFin, pesosFin, usdFin } from "@/components/admin/finanzas-formato";

export type Seccion = "fijos" | "impuestos" | "dolar";

type Comun = { datos: DatosFinanzas; puedeGuardar: boolean; recargar: () => void };

export function SeccionPlegable({
  id,
  titulo,
  ayuda,
  abierta,
  alAlternar,
  children,
}: {
  id: Seccion;
  titulo: string;
  ayuda: string;
  abierta: boolean;
  alAlternar: (s: Seccion | null) => void;
  children: React.ReactNode;
}) {
  return (
    <section id={`editor-${id}`} className="scroll-mt-24 rounded-2xl border border-linea bg-panel">
      <button
        type="button"
        aria-expanded={abierta}
        onClick={() => alAlternar(abierta ? null : id)}
        className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl px-5 py-3 text-left hover:bg-realce"
      >
        <span className="text-base font-semibold tracking-tight">{titulo}</span>
        <span className="text-sm text-suave">{abierta ? "Ocultar" : "Ver y editar"}</span>
      </button>
      {abierta && (
        <div className="border-t border-linea px-5 pb-5 pt-4">
          <p className="mb-4 max-w-2xl text-sm text-suave">{ayuda}</p>
          {children}
        </div>
      )}
    </section>
  );
}

function useGuardado(recargar: () => void) {
  const [estado, setEstado] = useState<{ tipo: "ocioso" | "guardando" | "ok" | "error"; texto?: string }>({ tipo: "ocioso" });
  async function correr(f: () => Promise<Resultado>, mensajeOk: string): Promise<boolean> {
    setEstado({ tipo: "guardando" });
    const r = await f();
    if (r.ok) {
      setEstado({ tipo: "ok", texto: mensajeOk });
      recargar();
      return true;
    }
    setEstado({ tipo: "error", texto: r.error });
    return false;
  }
  return { estado, correr, fallar: (texto: string) => setEstado({ tipo: "error", texto }), limpiar: () => setEstado({ tipo: "ocioso" }) };
}

function Estado({ estado }: { estado: ReturnType<typeof useGuardado>["estado"] }) {
  if (estado.tipo === "guardando") return <p className="text-sm text-suave">Guardando…</p>;
  if (estado.tipo === "ok") return <p role="status" className="text-sm font-medium text-emerald-800 dark:text-emerald-300">{estado.texto}</p>;
  if (estado.tipo === "error") return <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">{estado.texto}</p>;
  return null;
}

function Campo({ etiqueta, children, ancho = "" }: { etiqueta: string; children: React.ReactNode; ancho?: string }) {
  return (
    <label className={`block min-w-0 text-sm font-medium ${ancho}`}>
      {etiqueta}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

const AVISO_EJEMPLO = "Estás viendo datos de ejemplo: acá no se guarda nada.";

function BotonBorrar({ onBorrar, deshabilitado }: { onBorrar: () => void; deshabilitado: boolean }) {
  const [confirmar, setConfirmar] = useState(false);
  if (!confirmar)
    return (
      <Boton variante="sutil" disabled={deshabilitado} onClick={() => setConfirmar(true)}>
        Borrar
      </Boton>
    );
  return (
    <span className="inline-flex flex-wrap gap-2">
      <Boton variante="secundario" onClick={() => setConfirmar(false)}>
        No, dejarlo
      </Boton>
      <Boton variante="primario" onClick={onBorrar}>
        Sí, borrar
      </Boton>
    </span>
  );
}

function Fila({ titulo, detalle, acciones }: { titulo: string; detalle: string; acciones?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words text-sm font-semibold">{titulo}</p>
        <p className="break-words text-xs text-suave">{detalle}</p>
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </li>
  );
}

const rango = (desde: string, hasta?: string | null) => `desde ${nombreMesFin(desde)}${hasta ? ` hasta ${nombreMesFin(hasta)}` : ", sin fecha de fin"}`;

// ---------- Costos fijos ----------
export function EditorCostosFijos({ datos, puedeGuardar, recargar }: Comun) {
  const vacio = { id: "", concepto: "", monto: "", moneda: "ARS", desde: "", hasta: "", nota: "" };
  const [f, setF] = useState(vacio);
  const g = useGuardado(recargar);
  const set = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!puedeGuardar) return g.fallar(AVISO_EJEMPLO);
    const monto = leerNumero(f.monto);
    if (!f.concepto.trim()) return g.fallar("Poné un concepto, por ejemplo “Cuota del monotributo”.");
    if (monto == null || monto < 0) return g.fallar("El monto tiene que ser un número de cero o más.");
    if (!esMes(f.desde.trim()) || (f.hasta.trim() && !esMes(f.hasta.trim()))) return g.fallar("Los meses se escriben AAAA-MM, por ejemplo 2026-10.");
    const ok = await g.correr(
      () =>
        guardarCostoFijo({
          id: f.id || undefined,
          concepto: f.concepto,
          monto,
          moneda: f.moneda as "USD" | "ARS",
          desde: f.desde.trim(),
          hasta: f.hasta.trim() || null,
          nota: f.nota.trim() || null,
        }),
      "Guardado.",
    );
    if (ok) setF(vacio);
  }

  return (
    <div>
      <p className="mb-3 text-sm text-suave">
        La cuota del monotributo va como costo fijo en pesos. Los costos fijos se reparten en partes iguales entre los clientes que pagan; Multimarcas cuenta como uno.
      </p>
      {datos.costosFijos.length === 0 ? (
        <p className="text-sm text-suave">Todavía no cargaste costos fijos.</p>
      ) : (
        <ul className="divide-y divide-linea">
          {datos.costosFijos.map((c, i) => (
            <Fila
              key={c.id ?? i}
              titulo={`${c.concepto} · ${c.moneda === "USD" ? usdFin(c.monto) : pesosFin(c.monto)}`}
              detalle={`${rango(c.desde, c.hasta)}${c.nota ? ` · ${c.nota}` : ""}`}
              acciones={
                c.id ? (
                  <>
                    <Boton
                      variante="secundario"
                      onClick={() => {
                        setF({ id: c.id!, concepto: c.concepto, monto: String(c.monto), moneda: c.moneda, desde: c.desde, hasta: c.hasta ?? "", nota: c.nota ?? "" });
                        g.limpiar();
                      }}
                    >
                      Editar
                    </Boton>
                    <BotonBorrar deshabilitado={!puedeGuardar} onBorrar={() => void g.correr(() => borrarCostoFijo(c.id!), "Borrado.")} />
                  </>
                ) : null
              }
            />
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="mt-4 grid gap-3 border-t border-linea pt-4 sm:grid-cols-2 lg:grid-cols-3" noValidate>
        <p className="text-sm font-semibold sm:col-span-2 lg:col-span-3">{f.id ? "Editando un costo fijo" : "Agregar un costo fijo"}</p>
        <Campo etiqueta="Concepto"><input value={f.concepto} onChange={set("concepto")} maxLength={120} className={CAMPO} placeholder="Ej.: Cuota del monotributo" /></Campo>
        <Campo etiqueta="Monto"><input value={f.monto} onChange={set("monto")} inputMode="decimal" className={CAMPO} placeholder="Ej.: 68000" /></Campo>
        <Campo etiqueta="Moneda">
          <Selector
            valor={f.moneda}
            onCambio={(moneda) => setF((x) => ({ ...x, moneda }))}
            ariaLabel="Moneda"
            className="min-h-11"
            opciones={[
              { valor: "ARS", etiqueta: "Pesos (ARS)" },
              { valor: "USD", etiqueta: "Dólares (USD)" },
            ]}
          />
        </Campo>
        <Campo etiqueta="Desde (AAAA-MM)"><input value={f.desde} onChange={set("desde")} inputMode="numeric" maxLength={7} className={CAMPO} placeholder="2026-10" /></Campo>
        <Campo etiqueta="Hasta (opcional, AAAA-MM)"><input value={f.hasta} onChange={set("hasta")} inputMode="numeric" maxLength={7} className={CAMPO} placeholder="Vacío si sigue" /></Campo>
        <Campo etiqueta="Nota (opcional)"><input value={f.nota} onChange={set("nota")} className={CAMPO} /></Campo>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
          <Boton type="submit" variante="primario" disabled={g.estado.tipo === "guardando"}>{f.id ? "Guardar cambios" : "Agregar costo"}</Boton>
          {f.id && <Boton variante="secundario" onClick={() => { setF(vacio); g.limpiar(); }}>Cancelar</Boton>}
          <Estado estado={g.estado} />
        </div>
      </form>
    </div>
  );
}

// ---------- Impuestos ----------
export function EditorImpuestos({ datos, puedeGuardar, recargar }: Comun) {
  const vacio = { id: "", concepto: "", porcentaje: "", desde: "", hasta: "", nota: "" };
  const [f, setF] = useState(vacio);
  const g = useGuardado(recargar);
  const set = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!puedeGuardar) return g.fallar(AVISO_EJEMPLO);
    const pct = leerNumero(f.porcentaje);
    if (!f.concepto.trim()) return g.fallar("Poné un concepto, por ejemplo “Ingresos Brutos”.");
    if (pct == null || pct < 0 || pct > 100) return g.fallar("El porcentaje es un número de 0 a 100.");
    if (!esMes(f.desde.trim()) || (f.hasta.trim() && !esMes(f.hasta.trim()))) return g.fallar("Los meses se escriben AAAA-MM, por ejemplo 2026-10.");
    const ok = await g.correr(
      () => guardarImpuesto({ id: f.id || undefined, concepto: f.concepto, porcentaje: pct, desde: f.desde.trim(), hasta: f.hasta.trim() || null, nota: f.nota.trim() || null }),
      "Guardado.",
    );
    if (ok) setF(vacio);
  }

  return (
    <div>
      {datos.impuestos.length === 0 ? (
        <p className="text-sm text-suave">Todavía no cargaste impuestos.</p>
      ) : (
        <ul className="divide-y divide-linea">
          {datos.impuestos.map((c, i) => (
            <Fila
              key={c.id ?? i}
              titulo={`${c.concepto} · ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(c.porcentaje)} %`}
              detalle={`${rango(c.desde, c.hasta)}${c.nota ? ` · ${c.nota}` : ""}`}
              acciones={
                c.id ? (
                  <>
                    <Boton variante="secundario" onClick={() => { setF({ id: c.id!, concepto: c.concepto, porcentaje: String(c.porcentaje), desde: c.desde, hasta: c.hasta ?? "", nota: c.nota ?? "" }); g.limpiar(); }}>
                      Editar
                    </Boton>
                    <BotonBorrar deshabilitado={!puedeGuardar} onBorrar={() => void g.correr(() => borrarImpuesto(c.id!), "Borrado.")} />
                  </>
                ) : null
              }
            />
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="mt-4 grid gap-3 border-t border-linea pt-4 sm:grid-cols-2 lg:grid-cols-3" noValidate>
        <p className="text-sm font-semibold sm:col-span-2 lg:col-span-3">{f.id ? "Editando un impuesto" : "Agregar un impuesto"}</p>
        <Campo etiqueta="Concepto"><input value={f.concepto} onChange={set("concepto")} maxLength={120} className={CAMPO} placeholder="Ej.: Ingresos Brutos" /></Campo>
        <Campo etiqueta="Porcentaje sobre lo cobrado"><input value={f.porcentaje} onChange={set("porcentaje")} inputMode="decimal" className={CAMPO} placeholder="Ej.: 3" /></Campo>
        <Campo etiqueta="Desde (AAAA-MM)"><input value={f.desde} onChange={set("desde")} inputMode="numeric" maxLength={7} className={CAMPO} placeholder="2026-10" /></Campo>
        <Campo etiqueta="Hasta (opcional, AAAA-MM)"><input value={f.hasta} onChange={set("hasta")} inputMode="numeric" maxLength={7} className={CAMPO} placeholder="Vacío si sigue" /></Campo>
        <Campo etiqueta="Nota (opcional)"><input value={f.nota} onChange={set("nota")} className={CAMPO} /></Campo>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
          <Boton type="submit" variante="primario" disabled={g.estado.tipo === "guardando"}>{f.id ? "Guardar cambios" : "Agregar impuesto"}</Boton>
          {f.id && <Boton variante="secundario" onClick={() => { setF(vacio); g.limpiar(); }}>Cancelar</Boton>}
          <Estado estado={g.estado} />
        </div>
      </form>
    </div>
  );
}

// ---------- Dólar del mes ----------
export function EditorDolar({ datos, puedeGuardar, recargar, mesSugerido }: Comun & { mesSugerido: MesAAAAMM }) {
  const [mes, setMes] = useState("");
  const [valor, setValor] = useState("");
  const g = useGuardado(recargar);
  const lista = [...datos.cotizaciones].sort((a, b) => (a.mes < b.mes ? 1 : -1)).slice(0, 12);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!puedeGuardar) return g.fallar(AVISO_EJEMPLO);
    const m = (mes || mesSugerido).trim();
    const v = leerNumero(valor);
    if (!esMes(m)) return g.fallar("El mes se escribe AAAA-MM, por ejemplo 2026-10.");
    if (v == null || v <= 0) return g.fallar("El dólar tiene que ser un número mayor que cero.");
    const ok = await g.correr(() => guardarCotizacion(m, v), "Guardado.");
    if (ok) { setMes(""); setValor(""); }
  }

  return (
    <div>
      <p className="mb-3 text-sm text-suave">El dólar es el de tu tarjeta, una vez por mes.</p>
      {lista.length === 0 ? (
        <p className="text-sm text-suave">Todavía no cargaste ningún dólar.</p>
      ) : (
        <ul className="divide-y divide-linea">
          {lista.map((c) => (
            <Fila
              key={c.mes}
              titulo={`${nombreMesFin(c.mes)} · ${pesosFin(c.pesosPorUsd)} por dólar`}
              detalle={c.mes}
              acciones={<Boton variante="secundario" onClick={() => { setMes(c.mes); setValor(String(c.pesosPorUsd)); g.limpiar(); }}>Corregir</Boton>}
            />
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="mt-4 grid gap-3 border-t border-linea pt-4 sm:grid-cols-2" noValidate>
        <p className="text-sm font-semibold sm:col-span-2">Cargar el dólar de un mes</p>
        <Campo etiqueta="Mes (AAAA-MM)"><input value={mes} onChange={(e) => setMes(e.target.value)} inputMode="numeric" maxLength={7} className={CAMPO} placeholder={mesSugerido} /></Campo>
        <Campo etiqueta="Pesos por dólar"><input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" className={CAMPO} placeholder="Ej.: 1450" /></Campo>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Boton type="submit" variante="primario" disabled={g.estado.tipo === "guardando"}>Guardar dólar</Boton>
          <Estado estado={g.estado} />
        </div>
      </form>
    </div>
  );
}
