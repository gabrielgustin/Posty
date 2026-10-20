"use client";

import { useEffect, useState } from "react";
import { Boton } from "@/components/ui";
import { cobroDisponible, estadoDeLaSuscripcion, pedirSuscripcion, type EstadoCobro } from "@/lib/mp/cliente";
import { formatoPesos } from "@/lib/precios";
import type { Estudio } from "@/lib/tipos";

// Botón que lleva a Mercado Pago para autorizar el cobro mensual. Se usa en el Perfil y en la pantalla de cuenta en pausa.
export function BotonSuscribir({ cuentaId, etiqueta = "Suscribirme con Mercado Pago" }: { cuentaId: string; etiqueta?: string }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  if (!cobroDisponible) return null;

  async function ir() {
    setCargando(true);
    setError("");
    const r = await pedirSuscripcion(cuentaId);
    if ("url" in r) {
      window.location.href = r.url;
      return;
    }
    setError(r.error);
    setCargando(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        <Boton onClick={ir} disabled={cargando}>
          {cargando ? "Abriendo Mercado Pago…" : etiqueta}
        </Boton>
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
  const [datos, setDatos] = useState<{ estado: EstadoCobro; monto: number | null } | null | undefined>(undefined);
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
