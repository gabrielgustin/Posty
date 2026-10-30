"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Confirmacion } from "@/components/confirmacion";
import { Seccion } from "@/components/perfil/perfil";
import { Suscripcion } from "@/components/perfil/suscripcion";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, Encabezado, Icono } from "@/components/ui";
import { eliminarAcceso } from "@/lib/accesos";
import { esDueno } from "@/lib/admin/es-dueno";
import { cambiarClaveConActual, emailDeLaSesion, validarClaveNueva } from "@/lib/clave";
import { descargar } from "@/lib/descarga";
import { cancelarCobro, cobroDisponible, estadoDeLaSuscripcion } from "@/lib/mp/cliente";
import type { Estudio } from "@/lib/tipos";

const CAMPO_CLAVE = `${CAMPO} !text-[16px]`;

const AVISOS_CLAVE = {
  "actual-incorrecta": "La contraseña actual no es correcta.",
  misma: "Elegí una distinta de la actual.",
  debil: "Esa contraseña es muy fácil de adivinar. Probá con otra más larga.",
  demasiados: "Probaste muchas veces. Esperá unos minutos y probá de nuevo.",
  error: "No pudimos cambiar tu contraseña. Probá de nuevo en un rato.",
} as const;

// Cambiar la contraseña (pide la actual). Con la demostración no hay contraseña; si mira un administrador
// la cuenta de un cliente, no se muestra.
function CambiarClave() {
  const { real } = useEstudio();
  const [email, setEmail] = useState<string | null>(null);
  const [dueno, setDueno] = useState(false);
  const [ver, setVer] = useState(false);
  const [enCurso, setEnCurso] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    if (!real) return;
    let vigente = true;
    esDueno()
      .then((v) => vigente && setDueno(v))
      .catch(() => undefined);
    emailDeLaSesion().then((e) => vigente && setEmail(e));
    return () => {
      vigente = false;
    };
  }, [real]);

  if (!real) {
    return (
      <div>
        <p className="text-sm font-medium">Tu contraseña</p>
        <p className="mt-1 text-sm text-suave">En la demostración no hay contraseña para cambiar.</p>
      </div>
    );
  }
  if (dueno || !email) return null;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const actual = String(datos.get("actual") ?? "");
    const nueva = String(datos.get("nueva") ?? "");
    const v = validarClaveNueva(nueva, String(datos.get("repetida") ?? ""));
    if (!v.ok) {
      setAviso({
        ok: false,
        texto: v.motivo === "corta" ? "Tiene que tener al menos 8 caracteres." : "Las dos contraseñas no coinciden.",
      });
      return;
    }
    setAviso(null);
    setEnCurso(true);
    const r = await cambiarClaveConActual(actual, nueva);
    setEnCurso(false);
    if (r === "ok") {
      formulario.reset();
      setAviso({ ok: true, texto: "Listo: cambiaste tu contraseña y cerramos tus sesiones en otros dispositivos." });
    } else setAviso({ ok: false, texto: AVISOS_CLAVE[r] });
  }

  const tipo = ver ? "text" : "password";
  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">Tu contraseña</p>
        <p className="mt-1 break-words text-sm text-suave">
          Entrás con: <strong className="font-semibold text-tinta">{email}</strong>
        </p>
      </div>
      <label className="block text-sm font-medium">
        Contraseña actual
        <input name="actual" type={tipo} autoComplete="current-password" required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      <label className="block text-sm font-medium">
        Contraseña nueva
        <input name="nueva" type={tipo} autoComplete="new-password" minLength={8} required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      <label className="block text-sm font-medium">
        Repetí la contraseña nueva
        <input name="repetida" type={tipo} autoComplete="new-password" minLength={8} required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      {aviso && (
        <p
          role={aviso.ok ? "status" : "alert"}
          className={`rounded-xl px-4 py-3 text-sm text-tinta ${aviso.ok ? "bg-emerald-500/15" : "bg-coral/15"}`}
        >
          {aviso.texto}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" variante="primario" disabled={enCurso}>
          {enCurso ? "Cambiando…" : "Cambiar contraseña"}
        </Boton>
        <Boton onClick={() => setVer((v) => !v)} aria-pressed={ver}>
          {ver ? "Ocultar contraseñas" : "Mostrar contraseñas"}
        </Boton>
      </div>
    </form>
  );
}

// "2026-11-21" -> "21 de noviembre" (la fecha viene sin hora: se lee al mediodía UTC para que no cambie de día).
function fechaCorta(dia: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
}

// Contraseña, descarga y eliminación de los datos de la cuenta.
function MisDatos({ estudio }: { estudio: Estudio }) {
  const { piezas, historial, eliminarEstudio } = useEstudio();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [borrando, setBorrando] = useState(false);
  const [errorBaja, setErrorBaja] = useState("");
  const coincide = escrito.trim().toLowerCase() === estudio.nombre.trim().toLowerCase();

  function exportar() {
    const datos = {
      exportadoEl: new Date().toISOString(),
      cuenta: estudio,
      publicaciones: piezas,
      historial,
    };
    descargar(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }), `posty-${estudio.slug}-datos.json`);
  }

  async function eliminar() {
    setBorrando(true);
    setErrorBaja("");
    // Primero se cancela el cobro en Mercado Pago: si no se puede, no se borra nada (no se cobra a una cuenta borrada).
    const baja = await cancelarCobro(estudio.id);
    if (!baja.ok) {
      setErrorBaja(baja.error);
      setBorrando(false);
      return;
    }
    eliminarAcceso(estudio.slug);
    await eliminarEstudio(estudio.id);
    router.replace("/");
  }

  return (
    <div className="flex flex-col gap-6">
      <CambiarClave />

      <div className="border-t border-linea pt-6">
        <p className="text-sm font-medium">Descargá una copia de tus datos</p>
        <p className="mt-1 text-sm text-suave">
          Un archivo con tu perfil, tus publicaciones y tu historial, para que te lo lleves.
        </p>
        <Boton className="mt-3" onClick={exportar}>
          <Icono nombre="entrega" className="size-4" />
          Descargar mis datos
        </Boton>
      </div>

      <div className="border-t border-linea pt-6">
        <p className="text-sm font-medium">Eliminar mi cuenta</p>
        <p className="mt-1 text-sm text-suave">
          Se borran tu perfil, tus publicaciones y tu historial. No se puede deshacer.
        </p>
        {!abierto ? (
          <Boton variante="sutil" className="mt-3 text-red-700 dark:text-red-300" onClick={() => setAbierto(true)}>
            Quiero eliminar mi cuenta
          </Boton>
        ) : (
          <div className="mt-3 rounded-xl border border-red-600/30 bg-red-50 p-4 dark:bg-red-400/10">
            <p className="text-sm">
              Antes de eliminar, te recomendamos descargar tus datos. Para confirmar, escribí el nombre de tu marca:{" "}
              <strong className="font-semibold">{estudio.nombre}</strong>
            </p>
            <input
              value={escrito}
              onChange={(e) => setEscrito(e.target.value)}
              aria-label="Nombre de la marca para confirmar"
              className={`${CAMPO} mt-3`}
              autoComplete="off"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Boton
                onClick={() => {
                  setAbierto(false);
                  setEscrito("");
                }}
                disabled={borrando}
              >
                Cancelar
              </Boton>
              <Boton
                disabled={!coincide || borrando}
                onClick={eliminar}
                className="bg-red-700 text-white hover:bg-red-800 disabled:hover:bg-red-700"
              >
                {borrando ? "Eliminando…" : "Eliminar definitivamente"}
              </Boton>
            </div>
            {errorBaja && (
              <p role="alert" className="mt-3 text-sm text-tinta">
                {errorBaja}
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-suave">
        Más información en los{" "}
        <Link href="/terminos" className="underline underline-offset-4 hover:text-tinta">
          términos y condiciones
        </Link>{" "}
        y en la{" "}
        <Link href="/privacidad" className="underline underline-offset-4 hover:text-tinta">
          política de privacidad
        </Link>
        .
      </p>
    </div>
  );
}

export function Ajustes() {
  const { listo, estudio, guardarEstudio } = useEstudio();
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [procesandoBaja, setProcesandoBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState("");
  // Hasta cuándo sigue activa la cuenta tras la baja (AAAA-MM-DD) y si el cobro quedó cancelado en Mercado Pago.
  const [hastaBaja, setHastaBaja] = useState<string | null>(null);
  const [cobroCancelado, setCobroCancelado] = useState(false);
  const [versionCobro, setVersionCobro] = useState(0); // fuerza a «Cobro mensual» a volver a consultar

  const idBaja = estudio?.bajaSolicitada ? estudio.id : null;
  useEffect(() => {
    if (!idBaja || !cobroDisponible) return;
    let vivo = true;
    void estadoDeLaSuscripcion(idBaja).then((d) => {
      if (!vivo || !d) return;
      setHastaBaja((antes) => antes ?? d.vigenteHasta);
      setCobroCancelado(d.estado === "cancelada");
    });
    return () => {
      vivo = false;
    };
  }, [idBaja]);

  if (!listo || !estudio) return null;
  const cambiar = (cambios: Partial<Estudio>) => guardarEstudio({ ...estudio, ...cambios });

  return (
    <>
      <Encabezado titulo="Ajustes" descripcion="Tu cobro, tu baja y tus datos personales. Lo de tu marca y tu contenido está en el Perfil." />
      <div className="flex max-w-3xl flex-col gap-6">
          {/* Marca blanca: las cuentas de un revendedor no pagan por Mercado Pago ni piden la baja acá. */}
          {!estudio.revendedor && (
          <>
          <Seccion id="suscripcion" titulo="Cobro mensual" ayuda="Pagás con Mercado Pago. Sin permanencia: podés darte de baja cuando quieras.">
            <Suscripcion key={versionCobro} estudio={estudio} />
          </Seccion>

          <Seccion
            id="baja"
            titulo="Baja de la suscripción"
            ayuda="Sin permanencia. Si pedís la baja, se cancela el cobro automático y tu cuenta sigue activa hasta el final del mes que ya pagaste."
          >
            {estudio.bajaSolicitada ? (
              <div className="flex flex-col gap-3">
                <p className="rounded-xl bg-realce px-4 py-3 text-sm">
                  Pediste la baja el <strong>{fechaCorta(estudio.bajaSolicitada)}</strong>.{" "}
                  {hastaBaja ? (
                    <>
                      Tu cuenta sigue activa hasta el <strong>{fechaCorta(hastaBaja)}</strong> y después no se renueva.
                    </>
                  ) : (
                    "Tu cuenta sigue activa hasta el final del período pagado y después no se renueva."
                  )}
                </p>
                <div>
                  <Boton
                    onClick={() => {
                      cambiar({ bajaSolicitada: undefined });
                      setVersionCobro((v) => v + 1);
                    }}
                  >
                    Me arrepentí, quiero seguir
                  </Boton>
                  {cobroCancelado && (
                    <p className="mt-2 text-sm text-suave">
                      El cobro automático ya se canceló: para seguir, volvé a suscribirte en «Cobro mensual»
                      {hastaBaja ? `. No pagás dos veces: el próximo cobro será el ${fechaCorta(hastaBaja)}` : ""}.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <Boton onClick={() => setConfirmandoBaja(true)}>Pedir la baja</Boton>
              </div>
            )}
          </Seccion>

          {confirmandoBaja && (
            <Confirmacion
              titulo="¿Querés pedir la baja?"
              confirmar="Sí, pedir la baja"
              cancelar="No, seguir con Posty"
              ocupado={procesandoBaja}
              error={errorBaja}
              onCerrar={() => {
                setConfirmandoBaja(false);
                setErrorBaja("");
              }}
              onConfirmar={async () => {
                setProcesandoBaja(true);
                setErrorBaja("");
                // Primero se cancela el cobro en Mercado Pago; si falla, la baja no se registra y se avisa.
                const r = await cancelarCobro(estudio.id);
                setProcesandoBaja(false);
                if (!r.ok) {
                  setErrorBaja(r.error);
                  return;
                }
                setHastaBaja(r.hasta);
                setCobroCancelado(r.cancelado);
                cambiar({ bajaSolicitada: new Date().toISOString().slice(0, 10) });
                setVersionCobro((v) => v + 1);
                setConfirmandoBaja(false);
              }}
            >
              <p>Se cancela el cobro automático. Tu cuenta sigue activa hasta el final del mes que ya pagaste y después no se renueva.</p>
              <p className="mt-2">Si te arrepentís, podés volver a suscribirte sin pagar dos veces.</p>
            </Confirmacion>
          )}
          </>
          )}

          <Seccion id="datos" titulo="Mis datos" ayuda="Tu información es tuya: te la podés llevar o borrar cuando quieras.">
            <MisDatos estudio={estudio} />
          </Seccion>

      </div>
    </>
  );
}
