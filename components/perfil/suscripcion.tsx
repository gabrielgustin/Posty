"use client";

import { useEffect, useState } from "react";
import { Boton, CAMPO } from "@/components/ui";
import { cobroDisponible, estadoDeLaSuscripcion, pedirSuscripcion, type EstadoCobro } from "@/lib/mp/cliente";
import { formatoPesos } from "@/lib/precios";
import type { Estudio } from "@/lib/tipos";

// Botón que lleva a Mercado Pago para autorizar el cobro mensual. Se usa en el Perfil y en la pantalla de cuenta en pausa.
// Mercado Pago solo deja pagar a la cuenta cuyo correo coincide, y puede no ser el de Posty: el campo arranca vacío y es
// obligatorio, para que la persona lo escriba a propósito en lugar de aceptar uno por defecto.
const CORREO_VALIDO = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export function BotonSuscribir({ cuentaId, etiqueta = "Suscribirme con Mercado Pago" }: { cuentaId: string; etiqueta?: string }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const valido = CORREO_VALIDO.test(email.trim());
  if (!cobroDisponible) return null;

  async function ir() {
    setCargando(true);
    setError("");
    const r = await pedirSuscripcion(cuentaId, email.trim());
    if ("url" in r) {
      window.location.href = r.url;
      return;
    }
    setError(r.error);
    setCargando(false);
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="rounded-2xl border-2 border-coral bg-realce p-4">
        <label htmlFor={`correo-mp-${cuentaId}`} className="block font-titulo text-base font-bold">
          1. Escribí el correo de tu cuenta de Mercado Pago
        </label>
        <p className="mt-1 text-sm">
          Es el correo con el que vas a <strong>iniciar sesión en Mercado Pago</strong> para pagar. Puede ser distinto del que usás en
          Posty. Si no coincide, el pago va a fallar.
        </p>
        <input
          id={`correo-mp-${cuentaId}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="tucorreo@ejemplo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={email !== "" && !valido}
          className={`${CAMPO} mt-3`}
        />
        {email !== "" && !valido && <p className="mt-1 text-sm text-tinta">Revisá el correo: no parece válido.</p>}
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-titulo text-base font-bold">2. Pagá con tarjeta en Mercado Pago</p>
        <div>
          <Boton onClick={ir} disabled={cargando || !valido}>
            {cargando ? "Abriendo Mercado Pago…" : etiqueta}
          </Boton>
        </div>
        {!valido && <p className="text-sm text-suave">Escribí primero el correo para habilitar el botón.</p>}
      </div>
      {error && (
        <p role="alert" className="text-sm text-tinta">
          {error}
        </p>
      )}
    </div>
  );
}

// Estado del cobro de la cuenta dentro del Perfil.
export function Suscripcion({ estudio }: { estudio: Estudio }) {
  const [datos, setDatos] = useState<{ estado: EstadoCobro; monto: number | null; vigenteHasta: string | null } | null | undefined>(undefined);
  const esMarcaExtra = Boolean(estudio.grupo && estudio.grupo !== estudio.id);

  useEffect(() => {
    if (!cobroDisponible || esMarcaExtra) return;
    let vivo = true;
    void estadoDeLaSuscripcion(estudio.id).then((d) => vivo && setDatos(d));
    return () => {
      vivo = false;
    };
  }, [estudio.id, esMarcaExtra]);

  if (!cobroDisponible) return <p className="text-sm text-suave">El cobro automático se activa cuando tu cuenta esté conectada.</p>;
  if (esMarcaExtra) return <p className="text-sm text-suave">Esta marca se cobra junto con tu cuenta principal.</p>;
  if (datos === undefined) return <p className="text-sm text-suave">Consultando…</p>;
  if (datos === null) return <p className="text-sm text-suave">El cobro automático todavía no está disponible.</p>;

  const gratis = estudio.pruebaHasta ? `Tu primer mes es gratis hasta el ${estudio.pruebaHasta}.` : "";
  if (datos.estado === "autorizada") {
    return (
      <p className="rounded-xl bg-realce px-4 py-3 text-sm">
        Tu suscripción está activa{datos.monto ? ` (${formatoPesos(datos.monto)} por mes)` : ""}. {gratis}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {datos.estado === "pausada" || datos.estado === "cancelada" ? (
        <p className="rounded-xl bg-realce px-4 py-3 text-sm">Tu suscripción está {datos.estado}. Podés volver a suscribirte cuando quieras.</p>
      ) : (
        <p className="text-sm text-suave">
          Cargás tu tarjeta una sola vez en Mercado Pago y el cobro mensual es automático. {gratis}
        </p>
      )}
      <BotonSuscribir cuentaId={estudio.id} />
    </div>
  );
}
