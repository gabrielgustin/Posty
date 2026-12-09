"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  cambiarClaveRevendedor,
  crearCuentaRevendedor,
  type CampoRevendedor,
  type Resultado,
} from "@/app/admin/revendedores/acciones";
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

function Campo({
  etiqueta,
  error,
  idError,
  children,
}: {
  etiqueta: string;
  error?: string;
  idError?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {etiqueta}
      {children}
      {error && (
        <span id={idError} className="text-sm font-normal text-coral-profundo">
          {error}
        </span>
      )}
    </label>
  );
}

// Borde y anillo para el dato que está mal.
const MAL = "border-coral ring-2 ring-coral/40";

function NuevaCuenta() {
  // Se envía a mano (sin `action` en el form) para que React no vacíe los campos cuando hay un error.
  const [estado, setEstado] = useState<Resultado>(null);
  const [enCurso, iniciar] = useTransition();
  const [revendedor, setRevendedor] = useState<string>(REVENDEDORES[0]);
  const [plan, setPlan] = useState("inicial");
  const [nombre, setNombre] = useState("");
  const [rubro, setRubro] = useState("");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const formulario = useRef<HTMLFormElement>(null);

  const campoMal: CampoRevendedor | undefined = estado && !estado.ok ? estado.campo : undefined;
  const errorDe = (c: CampoRevendedor) => (campoMal === c && estado && !estado.ok ? estado.error : undefined);
  // Al corregir el dato marcado, se apaga la marca.
  const limpiar = (c: CampoRevendedor) => {
    if (campoMal === c) setEstado(null);
  };

  // Lleva la vista y el cursor al dato que está mal.
  useEffect(() => {
    if (!campoMal) return;
    const el = formulario.current?.querySelector<HTMLElement>(`[data-campo="${campoMal}"]`);
    const foco = el?.matches("input, button") ? el : el?.querySelector<HTMLElement>("button, input");
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    foco?.focus({ preventScroll: true });
  }, [estado, campoMal]);

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await crearCuentaRevendedor(null, datos);
      setEstado(r);
      if (r?.ok) {
        setNombre("");
        setRubro("");
        setEmail("");
        setClave("");
      }
    });
  }

  return (
    <Tarjeta className="p-5">
      <h2 className="font-titulo text-lg font-bold">Nueva cuenta</h2>
      <p className="mt-1 text-sm text-suave">Queda activa, sin prueba ni cobro por Mercado Pago, y no se manda ningún mail.</p>
      <form ref={formulario} onSubmit={enviar} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Revendedor" error={errorDe("revendedor")}>
          <input type="hidden" name="revendedor" value={revendedor} />
          <div data-campo="revendedor" className={`rounded-xl ${campoMal === "revendedor" ? MAL : ""}`}>
            <Selector
              valor={revendedor}
              onCambio={(v) => {
                setRevendedor(v);
                limpiar("revendedor");
              }}
              opciones={REVENDEDORES.map((r) => ({ valor: r, etiqueta: `${PLATAFORMAS[r].nombre} (${PLATAFORMAS[r].dominio})` }))}
            />
          </div>
        </Campo>
        <Campo etiqueta="Plan" error={errorDe("plan")}>
          <input type="hidden" name="plan" value={plan} />
          <div data-campo="plan" className={`rounded-xl ${campoMal === "plan" ? MAL : ""}`}>
            <Selector
              valor={plan}
              onCambio={(v) => {
                setPlan(v);
                limpiar("plan");
              }}
              opciones={[
                { valor: "inicial", etiqueta: PLANES.inicial.nombre },
                { valor: "avanzado", etiqueta: PLANES.avanzado.nombre },
              ]}
            />
          </div>
        </Campo>
        <Campo etiqueta="Nombre de la marca" error={errorDe("nombre")} idError="error-nombre">
          <input
            name="nombre"
            data-campo="nombre"
            maxLength={80}
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              limpiar("nombre");
            }}
            aria-invalid={campoMal === "nombre" || undefined}
            aria-describedby={campoMal === "nombre" ? "error-nombre" : undefined}
            className={`${CAMPO} ${campoMal === "nombre" ? MAL : ""}`}
          />
        </Campo>
        <Campo etiqueta="Rubro" error={errorDe("rubro")}>
          <input type="hidden" name="rubro" value={rubro} />
          <div data-campo="rubro" className={`rounded-xl ${campoMal === "rubro" ? MAL : ""}`}>
            <Selector
              valor={rubro}
              onCambio={(v) => {
                setRubro(v);
                limpiar("rubro");
              }}
              placeholder="Elegí un rubro"
              opciones={RUBROS.map((r) => ({ valor: r, etiqueta: r }))}
            />
          </div>
        </Campo>
        <Campo etiqueta="Email para ingresar" error={errorDe("email")} idError="error-email">
          <input
            name="email"
            data-campo="email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              limpiar("email");
            }}
            aria-invalid={campoMal === "email" || undefined}
            aria-describedby={campoMal === "email" ? "error-email" : undefined}
            className={`${CAMPO} ${campoMal === "email" ? MAL : ""}`}
          />
        </Campo>
        <Campo etiqueta="Contraseña (mínimo 8)" error={errorDe("clave")} idError="error-clave">
          <input
            name="clave"
            data-campo="clave"
            type="text"
            autoComplete="off"
            value={clave}
            onChange={(e) => {
              setClave(e.target.value);
              limpiar("clave");
            }}
            aria-invalid={campoMal === "clave" || undefined}
            aria-describedby={campoMal === "clave" ? "error-clave" : undefined}
            className={`${CAMPO} ${campoMal === "clave" ? MAL : ""}`}
          />
        </Campo>
        <div className="flex flex-col gap-3 sm:col-span-2">
          {/* Con un dato marcado, el aviso general solo indica dónde mirar; el detalle va debajo del campo. */}
          {estado && !estado.ok && estado.campo ? (
            <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
              Revisá el dato marcado. Lo demás que cargaste quedó guardado en el formulario.
            </p>
          ) : (
            <Aviso estado={estado} />
          )}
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
