"use client";

import { useActionState, useState } from "react";
import { cambiarClaveRevendedor, crearCuentaRevendedor, type Resultado } from "@/app/admin/revendedores/acciones";
import { EtiquetaCuenta } from "@/components/admin/comun";
import { Boton, CAMPO, Encabezado, Tarjeta } from "@/components/ui";
import { PLATAFORMAS, REVENDEDORES } from "@/lib/plataforma";
import { Selector } from "@/components/selector";
import { PLANES, RUBROS } from "@/lib/tipos";

export type CuentaRevendedor = { id: string; nombre: string; plan: string; estado: string; revendedor: string; email: string };

function Aviso({ estado }: { estado: Resultado }) {
  if (!estado) return null;
  return (
    <p role={estado.ok ? "status" : "alert"} className={`rounded-xl px-4 py-3 text-sm text-tinta ${estado.ok ? "bg-realce" : "bg-coral/15"}`}>
      {estado.ok ? estado.mensaje : estado.error}
    </p>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {etiqueta}
      {children}
    </label>
  );
}

function NuevaCuenta() {
  const [estado, accion, enCurso] = useActionState(crearCuentaRevendedor, null);
  const [revendedor, setRevendedor] = useState<string>(REVENDEDORES[0]);
  const [plan, setPlan] = useState("inicial");
  const [rubro, setRubro] = useState("");
  return (
    <Tarjeta className="p-5">
      <h2 className="font-titulo text-lg font-bold">Nueva cuenta</h2>
      <p className="mt-1 text-sm text-suave">Queda activa, sin prueba ni cobro por Mercado Pago, y no se manda ningún mail.</p>
      <form action={accion} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Revendedor">
          <input type="hidden" name="revendedor" value={revendedor} />
          <Selector
            valor={revendedor}
            onCambio={setRevendedor}
            opciones={REVENDEDORES.map((r) => ({ valor: r, etiqueta: `${PLATAFORMAS[r].nombre} (${PLATAFORMAS[r].dominio})` }))}
          />
        </Campo>
        <Campo etiqueta="Plan">
          <input type="hidden" name="plan" value={plan} />
          <Selector
            valor={plan}
            onCambio={setPlan}
            opciones={[
              { valor: "inicial", etiqueta: PLANES.inicial.nombre },
              { valor: "avanzado", etiqueta: PLANES.avanzado.nombre },
            ]}
          />
        </Campo>
        <Campo etiqueta="Nombre de la marca">
          <input name="nombre" required maxLength={80} className={CAMPO} />
        </Campo>
        <Campo etiqueta="Rubro">
          <input type="hidden" name="rubro" value={rubro} />
          <Selector
            valor={rubro}
            onCambio={setRubro}
            placeholder="Elegí un rubro"
            opciones={RUBROS.map((r) => ({ valor: r, etiqueta: r }))}
          />
        </Campo>
        <Campo etiqueta="Email para ingresar">
          <input name="email" type="email" required autoComplete="off" className={CAMPO} />
        </Campo>
        <Campo etiqueta="Contraseña (mínimo 8)">
          <input name="clave" type="text" required minLength={8} autoComplete="off" className={CAMPO} />
        </Campo>
        <div className="flex flex-col gap-3 sm:col-span-2">
          <Aviso estado={estado} />
          <Boton type="submit" variante="primario" disabled={enCurso} className="w-full sm:w-fit">
            {enCurso ? "Creando…" : "Crear cuenta"}
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

function CambiarClave({ cuenta }: { cuenta: CuentaRevendedor }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, enCurso] = useActionState(cambiarClaveRevendedor, null);
  if (!abierto) {
    return <Boton onClick={() => setAbierto(true)}>Cambiar contraseña</Boton>;
  }
  return (
    <form action={accion} className="flex w-full flex-col gap-2">
      <input type="hidden" name="cuenta" value={cuenta.id} />
      <div className="flex flex-wrap gap-2">
        <input
          name="clave"
          type="text"
          required
          minLength={8}
          autoComplete="off"
          aria-label={`Nueva contraseña de ${cuenta.nombre}`}
          placeholder="Nueva contraseña"
          className={`${CAMPO} min-w-0 flex-1`}
        />
        <Boton type="submit" variante="primario" disabled={enCurso}>
          {enCurso ? "Guardando…" : "Guardar"}
        </Boton>
        <Boton type="button" onClick={() => setAbierto(false)}>
          Cerrar
        </Boton>
      </div>
      <Aviso estado={estado} />
    </form>
  );
}

export function Revendedores({ cuentas, error }: { cuentas: CuentaRevendedor[]; error?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo="Revendedores"
        descripcion="Cuentas de marca blanca: se ven en el dominio del revendedor, sin nada de Posty. Se dan de alta y se les cambia la contraseña solo desde acá."
      />
      <NuevaCuenta />
      <Tarjeta className="p-5">
        <h2 className="font-titulo text-lg font-bold">Cuentas ({cuentas.length})</h2>
        {error && <p role="alert" className="mt-3 rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">{error}</p>}
        {!error && !cuentas.length && <p className="mt-3 text-sm text-suave">Todavía no hay cuentas de revendedores.</p>}
        <ul className="mt-3 flex flex-col divide-y divide-linea">
          {cuentas.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {c.nombre} <EtiquetaCuenta estado={c.estado} />
                </p>
                <p className="break-all text-sm text-suave">
                  {PLATAFORMAS[c.revendedor as (typeof REVENDEDORES)[number]]?.dominio ?? c.revendedor}/{c.id} · {c.email || "sin usuario"} ·{" "}
                  {PLANES[c.plan as keyof typeof PLANES]?.nombre ?? c.plan}
                </p>
              </div>
              <CambiarClave cuenta={c} />
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  );
}
