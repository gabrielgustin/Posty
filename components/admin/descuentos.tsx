"use client";

import { useActionState } from "react";
import { alternarDescuento, crearDescuento, eliminarDescuento } from "@/app/admin/descuentos/acciones";
import { Boton, CAMPO, Encabezado, Tarjeta } from "@/components/ui";

export type Descuento = { id: number; codigo: string; porcentaje: number; meses: number; vence: string | null; usos: number; usos_max: number | null; activo: boolean; nota: string | null };

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {etiqueta}
      {children}
    </label>
  );
}

const fecha = (iso: string) => iso.split("-").reverse().join("/");

function Nuevo() {
  const [estado, accion, enCurso] = useActionState(crearDescuento, null);
  return (
    <Tarjeta className="p-5">
      <h2 className="font-titulo text-lg font-bold">Nuevo código</h2>
      <p className="mt-1 text-sm text-suave">El descuento se aplica al plan durante los primeros meses de cobro; después vuelve al precio completo solo.</p>
      <form action={accion} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Código (letras y números)">
          <input name="codigo" required maxLength={20} autoCapitalize="characters" autoComplete="off" className={`${CAMPO} uppercase`} />
        </Campo>
        <Campo etiqueta="Descuento (%, de 1 a 90)">
          <input name="porcentaje" required inputMode="numeric" pattern="[0-9]+" className={CAMPO} />
        </Campo>
        <Campo etiqueta="Meses con descuento (1 a 24)">
          <input name="meses" required inputMode="numeric" pattern="[0-9]+" defaultValue="3" className={CAMPO} />
        </Campo>
        <Campo etiqueta="Usos máximos (vacío = sin límite)">
          <input name="usos" inputMode="numeric" pattern="[0-9]*" className={CAMPO} />
        </Campo>
        <Campo etiqueta="Vence el (vacío = no vence)">
          <input name="vence" type="date" className={`${CAMPO} w-auto`} />
        </Campo>
        <Campo etiqueta="Nota interna (opcional)">
          <input name="nota" maxLength={120} className={CAMPO} />
        </Campo>
        <div className="flex flex-col gap-3 sm:col-span-2">
          {estado && (
            <p role={estado.ok ? "status" : "alert"} className={`rounded-xl px-4 py-3 text-sm text-tinta ${estado.ok ? "bg-realce" : "bg-coral/15"}`}>
              {estado.ok ? estado.mensaje : estado.error}
            </p>
          )}
          <Boton type="submit" variante="primario" disabled={enCurso} className="w-full sm:w-fit">
            {enCurso ? "Creando…" : "Crear código"}
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

export function Descuentos({ lista, error }: { lista: Descuento[]; error?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <Encabezado titulo="Códigos de descuento" descripcion="Tus clientes los cargan al suscribirse. Las cuentas de revendedores no los usan (no pagan por Mercado Pago)." />
      <Nuevo />
      <Tarjeta className="p-5">
        <h2 className="font-titulo text-lg font-bold">Códigos ({lista.length})</h2>
        {error && <p role="alert" className="mt-3 rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">{error}</p>}
        {!error && !lista.length && <p className="mt-3 text-sm text-suave">Todavía no creaste ningún código.</p>}
        <ul className="mt-3 flex flex-col divide-y divide-linea">
          {lista.map((d) => (
            <li key={d.id} className={`flex flex-wrap items-center gap-3 py-3 ${d.activo ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  <span className="font-mono">{d.codigo}</span>
                  <span className="rounded-full bg-tinta px-2.5 py-0.5 text-xs font-bold text-fondo">{d.porcentaje}% por {d.meses} {d.meses === 1 ? "mes" : "meses"}</span>
                  {!d.activo && <span className="text-xs text-suave">Apagado</span>}
                </p>
                <p className="text-sm text-suave">
                  Usos: {d.usos}
                  {d.usos_max != null ? ` de ${d.usos_max}` : ""} · {d.vence ? `vence el ${fecha(d.vence)}` : "no vence"}
                  {d.nota ? ` · ${d.nota}` : ""}
                </p>
              </div>
              <form action={alternarDescuento.bind(null, d.id, !d.activo)}>
                <Boton type="submit">{d.activo ? "Apagar" : "Prender"}</Boton>
              </form>
              <form action={eliminarDescuento.bind(null, d.id)}>
                <Boton type="submit">Eliminar</Boton>
              </form>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  );
}
