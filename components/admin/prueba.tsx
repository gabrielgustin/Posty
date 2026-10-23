"use client";

import { useState } from "react";
import { Boton, CAMPO, Tarjeta } from "@/components/ui";
import { sumarDias } from "@/lib/resumen";
import type { Estudio } from "@/lib/tipos";

const hoy = () => new Date().toISOString().slice(0, 10);
const fechaLarga = (iso: string) => iso.split("-").reverse().join("/");

// Período de prueba de una cuenta: hasta qué día puede usarla sin cobro. Pasado ese día (más 3 de gracia), la tarea
// diaria pausa las cuentas en prueba que no pagaron (lib/mp/estado.ts). Sin fecha, la prueba no vence.
export function PruebaCuenta({ estudio, onGuardar }: { estudio: Estudio; onGuardar(hasta: string | null): void }) {
  const [fecha, setFecha] = useState(estudio.pruebaHasta ?? "");
  const actual = estudio.pruebaHasta;
  // Sumar días parte de la fecha actual si todavía no pasó; si ya pasó (o no hay), desde hoy.
  const base = actual && actual > hoy() ? actual : hoy();
  const aplicar = (hasta: string | null) => {
    setFecha(hasta ?? "");
    onGuardar(hasta);
  };

  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="text-lg font-semibold tracking-tight">Período de prueba</h2>
      <p className="mt-1 text-sm text-suave">
        {actual ? `Prueba hasta el ${fechaLarga(actual)}.` : "Sin fecha de fin: la prueba no vence."} Pasada la fecha (más 3 días de gracia), una cuenta
        en prueba que no pagó se pausa sola. Cambiarla acá no mueve la fecha del primer cobro en Mercado Pago de quien ya autorizó el débito.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Prueba hasta
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${CAMPO} w-auto`} />
        </label>
        <Boton variante="primario" disabled={!fecha || fecha === actual} onClick={() => aplicar(fecha)}>
          Guardar fecha
        </Boton>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[7, 15, 30].map((d) => (
          <Boton key={d} onClick={() => aplicar(sumarDias(base, d))}>
            Sumar {d} días
          </Boton>
        ))}
        <Boton disabled={!actual} onClick={() => aplicar(null)}>
          Sin vencimiento
        </Boton>
      </div>
    </Tarjeta>
  );
}
