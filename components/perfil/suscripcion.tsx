"use client";

import { useEffect, useState } from "react";
import { Boton, CAMPO } from "@/components/ui";
import { fechaLarga } from "@/lib/mp/aviso";
import { cobroDisponible, estadoDeLaSuscripcion, pedirSuscripcion, probarDescuento, type DatosCobro, type VistaDescuento } from "@/lib/mp/cliente";
import { normalizarCodigo } from "@/lib/mp/descuento";
import { formatoPesos } from "@/lib/precios";
import type { Estudio } from "@/lib/tipos";

// Botón que lleva a Mercado Pago para autorizar el cobro mensual. Se usa en el Perfil y en la pantalla de cuenta en pausa.
// Mercado Pago solo deja pagar a la cuenta cuyo correo coincide, y puede no ser el de Posty: el campo arranca vacío y es
// obligatorio, para que la persona lo escriba a propósito en lugar de aceptar uno por defecto.
const CORREO_VALIDO = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export function BotonSuscribir({ cuentaId, etiqueta = "Suscribirme con Mercado Pago", emailSugerido }: { cuentaId: string; etiqueta?: string; emailSugerido?: string }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  // Vista previa del código ya revisado por el servidor (el código aplicado es el que se ve acá).
  const [vista, setVista] = useState<(VistaDescuento & { codigo: string }) | null>(null);
  const [errorCodigo, setErrorCodigo] = useState("");
  const [revisando, setRevisando] = useState(false);
  const valido = CORREO_VALIDO.test(email.trim());
  if (!cobroDisponible) return null;

  async function ir() {
    setCargando(true);
    setError("");
    const r = await pedirSuscripcion(cuentaId, email.trim(), vista?.codigo ?? normalizarCodigo(codigo));
    if ("url" in r) {
      window.location.href = r.url;
      return;
    }
    setError(r.error);
    setCargando(false);
  }

  async function aplicarCodigo() {
    const limpio = normalizarCodigo(codigo);
    if (!limpio) return;
    setRevisando(true);
    setErrorCodigo("");
    const r = await probarDescuento(cuentaId, limpio);
    setRevisando(false);
    if ("error" in r) {
      setVista(null);
      setErrorCodigo(r.error);
      return;
    }
    setVista({ ...r, codigo: limpio });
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
        {emailSugerido && email.trim().toLowerCase() !== emailSugerido.toLowerCase() && (
          <button type="button" onClick={() => setEmail(emailSugerido)} className="toque mt-2 text-left text-sm font-semibold underline underline-offset-4">
            Uso el mismo correo: {emailSugerido}
          </button>
        )}
        {email !== "" && !valido && <p className="mt-1 text-sm text-tinta">Revisá el correo: no parece válido.</p>}
      </div>
      <div className="rounded-2xl border border-linea p-4">
        <label htmlFor={`codigo-${cuentaId}`} className="block text-sm font-semibold">
          ¿Tenés un código de descuento? (opcional)
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id={`codigo-${cuentaId}`}
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value);
              setVista(null);
              setErrorCodigo("");
            }}
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={30}
            className={`${CAMPO} min-w-0 flex-1 uppercase`}
          />
          <Boton onClick={aplicarCodigo} disabled={revisando || !normalizarCodigo(codigo) || vista?.codigo === normalizarCodigo(codigo)}>
            {revisando ? "Revisando…" : "Aplicar"}
          </Boton>
        </div>
        {vista && (
          <p role="status" className="mt-2 text-sm">
            Código aplicado: {vista.porcentaje}% de descuento los primeros {vista.meses} {vista.meses === 1 ? "mes" : "meses"} de cobro. Pagás{" "}
            <strong>{formatoPesos(vista.montoConDescuento)}</strong> por mes en vez de {formatoPesos(vista.monto)}; después vuelve al precio normal.
          </p>
        )}
        {errorCodigo && (
          <p role="alert" className="mt-2 text-sm text-tinta">
            {errorCodigo}
          </p>
        )}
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
  return (
    <div id="cobro" className="scroll-mt-20">
      <EstadoDelCobro estudio={estudio} />
    </div>
  );
}

function EstadoDelCobro({ estudio }: { estudio: Estudio }) {
  const [datos, setDatos] = useState<DatosCobro | null | undefined>(undefined);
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

  const gratis = estudio.pruebaHasta ? `Tu primer mes es gratis hasta el ${fechaLarga(estudio.pruebaHasta)}.` : "";
  if (datos.estado === "autorizada") {
    return (
      <p role="status" className="rounded-xl bg-realce px-4 py-3 text-sm">
        <strong>¡Listo! Tu débito automático está activo</strong>
        {datos.monto ? ` (${formatoPesos(datos.monto)} por mes)` : ""}.{" "}
        {datos.primerCobro ? `No se cobra nada hasta el ${fechaLarga(datos.primerCobro)}.` : gratis} Si te das de baja antes, no pagás nada.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {datos.estado === "pendiente" && (
        <p role="status" className="rounded-xl bg-realce px-4 py-3 text-sm">
          <strong>No terminaste de activar el débito.</strong> Hasta que lo autorices en Mercado Pago, tu cuenta no queda protegida del corte al terminar la prueba.
        </p>
      )}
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

// Último paso del alta: pedir el débito automático desde el primer día de la prueba. La fecha y el monto los calcula
// el servidor (los mismos que se van a cobrar). Se puede dejar para después; el panel lo recuerda.
export function PasoDebito({ cuentaId, emailSugerido, alMasTarde }: { cuentaId: string; emailSugerido?: string; alMasTarde: () => void }) {
  const [d, setD] = useState<DatosCobro | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    void estadoDeLaSuscripcion(cuentaId).then((r) => vivo && setD(r));
    return () => {
      vivo = false;
    };
  }, [cuentaId]);
  const fecha = d?.primerCobro ? fechaLarga(d.primerCobro) : null;
  const linea = [
    ["Hoy", "Empezás gratis: $0."],
    ["7 días antes", "Te avisamos en tu panel."],
    [fecha ?? "Al terminar tu mes gratis", `Primer cobro${d?.montoPrevisto ? ` de ${formatoPesos(d.montoPrevisto)}` : ""}.`],
  ];
  return (
    <div className="mx-auto mt-8 flex max-w-md flex-col gap-5 text-left">
      <ol className="flex flex-col gap-3" aria-label="Qué pasa y cuándo">
        {linea.map(([cuando, que], i) => (
          <li key={cuando} className="flex items-start gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-tinta text-xs font-bold text-fondo">{i + 1}</span>
            <p className="text-[15px] leading-snug">
              <strong>{cuando}:</strong> {que}
            </p>
          </li>
        ))}
      </ol>
      <p className="rounded-xl bg-sol/35 px-4 py-3 text-[14px] leading-relaxed">
        <strong>No te cobramos nada{fecha ? ` hasta el ${fecha}` : " durante tu mes gratis"}.</strong> Si te das de baja antes de esa fecha, no pagás nada.
        Sin permanencia: la baja es desde tu Perfil, en un clic.
      </p>
      <BotonSuscribir cuentaId={cuentaId} emailSugerido={emailSugerido} etiqueta="Activar débito y seguir gratis" />
      <p className="text-sm text-suave">Pagás dentro de Mercado Pago. Posty nunca ve los datos de tu tarjeta.</p>
      <button type="button" onClick={alMasTarde} className="toque self-start text-sm text-suave underline underline-offset-4">
        Prefiero hacerlo más tarde
      </button>
    </div>
  );
}
