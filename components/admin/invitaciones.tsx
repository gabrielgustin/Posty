"use client";

import { useCallback, useEffect, useState } from "react";
import { useDatos } from "@/components/proveedor-datos";
import { Boton, Encabezado, Tarjeta } from "@/components/ui";
import { Selector } from "@/components/selector";
import {
  contarRegistrosSinCuenta,
  crearInvitacion,
  enlaceDeInvitacion,
  enlaceDeWhatsApp,
  estadoDeInvitacion,
  fechaCorta,
  fijarRegistroAbierto,
  formatearCodigo,
  leerRegistroAbierto,
  listarInvitaciones,
  mensajeDeWhatsApp,
  nombreDePlanInvitado,
  revocarInvitacion,
  type EstadoInvitacion,
  type Invitacion,
  type NuevaInvitacion,
} from "@/lib/admin/invitaciones-base";

// Campo de formulario: 16 px en celular (el navegador no hace zoom al enfocar), 15 px desde md.
const CAMPO =
  "min-h-11 w-full rounded-xl border border-linea bg-panel px-3.5 py-2 text-base outline-none transition placeholder:text-suave/70 focus:border-coral-profundo/60 focus:ring-4 focus:ring-coral/15 md:text-[15px]";

const ETIQUETA: Record<EstadoInvitacion, { texto: string; clases: string }> = {
  pendiente: { texto: "Pendiente", clases: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200" },
  usada: { texto: "Usada", clases: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" },
  vencida: { texto: "Vencida", clases: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" },
  revocada: { texto: "Revocada", clases: "bg-stone-200 text-stone-700 dark:bg-stone-400/15 dark:text-stone-300" },
};

const AVISO_AMBAR = "rounded-xl border border-amber-400 bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/15 dark:text-amber-200";
const AVISO_ROJO = "rounded-xl border border-red-400 bg-red-100 px-4 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200";

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

function BotonCopiar({ texto, children, variante = "secundario" }: { texto: string; children: React.ReactNode; variante?: "primario" | "secundario" | "sutil" }) {
  const [hecho, setHecho] = useState<"si" | "no" | null>(null);
  useEffect(() => {
    if (!hecho) return;
    const t = setTimeout(() => setHecho(null), 2000);
    return () => clearTimeout(t);
  }, [hecho]);
  return (
    <Boton variante={variante} onClick={async () => setHecho((await copiar(texto)) ? "si" : "no")}>
      {hecho === "si" ? "¡Copiado!" : hecho === "no" ? "No se pudo copiar" : children}
    </Boton>
  );
}

type PlanForm = "inicial" | "avanzado" | "multi";

export function Invitaciones() {
  const { listo, real } = useDatos();
  const [lista, setLista] = useState<Invitacion[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [sinCuenta, setSinCuenta] = useState<number | null>(null);
  const [confirmaRegistro, setConfirmaRegistro] = useState(false);
  const [version, setVersion] = useState(0);
  const [ahora, setAhora] = useState(0);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [creada, setCreada] = useState<{ codigo: string; vence: string } | null>(null);
  const [revocando, setRevocando] = useState<number | null>(null);

  const [plan, setPlan] = useState<PlanForm>("inicial");
  const [marcas, setMarcas] = useState(3);
  const [reel, setReel] = useState(true);
  const [email, setEmail] = useState("");
  const [diasValidez, setDiasValidez] = useState(7);
  const [diasPrueba, setDiasPrueba] = useState(30);
  const [nota, setNota] = useState("");

  useEffect(() => {
    if (!listo) return;
    let vivo = true;
    void listarInvitaciones(real).then((r) => {
      if (!vivo) return;
      setAhora(Date.now());
      if (r.ok) {
        setLista(r.datos);
        setAviso(real ? null : "Estás viendo invitaciones de ejemplo. No se puede crear ni revocar nada.");
      } else {
        setAviso(r.error);
        void listarInvitaciones(false).then((e) => vivo && e.ok && setLista(e.datos));
      }
    });
    if (real) {
      void leerRegistroAbierto().then((r) => vivo && r.ok && setAbierto(r.datos));
      void contarRegistrosSinCuenta().then((r) => vivo && setSinCuenta(r.ok ? r.datos : null));
    }
    return () => {
      vivo = false;
    };
  }, [listo, real, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const esEjemplo = lista?.some((i) => i.ejemplo) ?? false;
  const puedeEscribir = real && !esEjemplo;

  async function cambiarRegistro(valor: boolean) {
    setOcupado(true);
    setMensaje(null);
    const r = await fijarRegistroAbierto(valor);
    setOcupado(false);
    setConfirmaRegistro(false);
    if (r.ok) setAbierto(valor);
    else setMensaje({ tipo: "error", texto: r.error });
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    const datos: NuevaInvitacion = {
      plan: plan === "inicial" ? "inicial" : "avanzado",
      marcas: plan === "multi" ? marcas : null,
      reel: plan === "multi" ? reel : false,
      email,
      diasValidez,
      diasPrueba,
      nota,
    };
    setOcupado(true);
    setMensaje(null);
    const r = await crearInvitacion(datos);
    setOcupado(false);
    if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
    setCreada({ codigo: r.datos, vence: new Date(Date.now() + diasValidez * 86_400_000).toISOString() });
    setEmail("");
    setNota("");
    recargar();
  }

  async function revocar(id: number) {
    setOcupado(true);
    setMensaje(null);
    const r = await revocarInvitacion(id);
    setOcupado(false);
    setRevocando(null);
    if (r.ok) {
      setMensaje({ tipo: "ok", texto: "Invitación revocada: ya no sirve para crear una cuenta." });
      recargar();
    } else setMensaje({ tipo: "error", texto: r.error });
  }

  const enlaceCreada = creada ? enlaceDeInvitacion(creada.codigo) : "";
  const textoCreada = creada ? mensajeDeWhatsApp({ vence: creada.vence }, enlaceCreada) : "";

  return (
    <div className="space-y-6">
      <Encabezado titulo="Invitaciones" descripcion="Con el lanzamiento cerrado, solo se crea una cuenta con una invitación tuya. Cada una sirve para una sola cuenta." />

      {aviso && (
        <p role="status" className={esEjemplo && real ? AVISO_AMBAR : esEjemplo ? AVISO_AMBAR : AVISO_ROJO}>
          {aviso}
        </p>
      )}
      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} className={mensaje.tipo === "error" ? AVISO_ROJO : "rounded-xl border border-emerald-400 bg-emerald-100 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200"}>
          {mensaje.texto}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Tarjeta className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-56">
              <h2 id="t-registro" className="text-base font-semibold">Registro abierto a cualquiera</h2>
              <p className="mt-1 text-sm text-suave">
                {abierto
                  ? "Hoy cualquier persona puede crear una cuenta sin invitación."
                  : "Apagado: solo pueden crear una cuenta quienes tengan una invitación."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={abierto}
              aria-labelledby="t-registro"
              disabled={!puedeEscribir || ocupado}
              onClick={() => (abierto ? void cambiarRegistro(false) : setConfirmaRegistro(true))}
              className="relative -my-1 inline-flex min-h-11 min-w-14 shrink-0 items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className={`flex h-7 w-12 items-center rounded-full px-0.5 transition ${abierto ? "bg-coral" : "bg-stone-300 dark:bg-stone-600"}`}>
                <span className={`size-6 rounded-full bg-white shadow transition-transform ${abierto ? "translate-x-5" : ""}`} />
              </span>
            </button>
          </div>
          {confirmaRegistro && (
            <div role="alertdialog" aria-label="Confirmar apertura del registro" className={`mt-3 ${AVISO_AMBAR}`}>
              <p className="font-medium">¿Abrir el registro a cualquiera?</p>
              <p className="mt-1">Se puede crear una cuenta sin invitación y quedan activas las pruebas gratis para cualquier persona. Podés volver a apagarlo cuando quieras.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Boton variante="primario" disabled={ocupado} onClick={() => void cambiarRegistro(true)}>Sí, abrir el registro</Boton>
                <Boton variante="secundario" onClick={() => setConfirmaRegistro(false)}>Cancelar</Boton>
              </div>
            </div>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <p className="text-sm text-suave">Registros sin cuenta</p>
          <p className="mt-2 font-titulo text-2xl font-bold tracking-tight tabular-nums">{sinCuenta == null ? "—" : sinCuenta}</p>
          <p className="mt-1 text-xs text-suave">
            Son personas que se registraron sin invitación válida: no pueden usar Posty. Podés borrarlas desde Supabase → Authentication → Users.
          </p>
        </Tarjeta>
      </div>

      <Tarjeta className="p-5 md:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Nueva invitación</h2>
        <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Plan
            <Selector<PlanForm>
              valor={plan}
              onCambio={setPlan}
              className="mt-1.5"
              opciones={[
                { valor: "inicial", etiqueta: "Constante" },
                { valor: "avanzado", etiqueta: "Imparable" },
                { valor: "multi", etiqueta: "Multimarcas" },
              ]}
            />
          </label>
          {plan === "multi" ? (
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <label className="block min-w-28 flex-1 text-sm font-medium">
                Marcas (3 a 10)
                <input className={`${CAMPO} mt-1.5`} type="number" inputMode="numeric" min={3} max={10} value={marcas} onChange={(e) => setMarcas(Number(e.target.value))} />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="size-5" checked={reel} onChange={(e) => setReel(e.target.checked)} />
                Con reel
              </label>
            </div>
          ) : (
            <span className="hidden sm:block" />
          )}
          <label className="block text-sm font-medium">
            Email (opcional)
            <input className={`${CAMPO} mt-1.5`} type="email" inputMode="email" autoComplete="off" placeholder="persona@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Nota (opcional)
            <input className={`${CAMPO} mt-1.5`} type="text" maxLength={200} placeholder="Para recordar quién es" value={nota} onChange={(e) => setNota(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            La invitación vence en
            <Selector
              valor={String(diasValidez)}
              onCambio={(d) => setDiasValidez(Number(d))}
              className="mt-1.5"
              opciones={[3, 7, 14, 30].map((d) => ({ valor: String(d), etiqueta: `${d} días` }))}
            />
          </label>
          <label className="block text-sm font-medium">
            Días de prueba gratis (0 a 90)
            <input className={`${CAMPO} mt-1.5`} type="number" inputMode="numeric" min={0} max={90} value={diasPrueba} onChange={(e) => setDiasPrueba(Number(e.target.value))} />
          </label>
          <div className="sm:col-span-2">
            <Boton type="submit" variante="primario" disabled={!puedeEscribir || ocupado} className="w-full sm:w-auto">
              {ocupado ? "Un momento…" : "Crear invitación"}
            </Boton>
            {!puedeEscribir && <p className="mt-2 text-xs text-suave">Para crear invitaciones ingresá como administrador con la base conectada.</p>}
          </div>
        </form>

        {creada && (
          <div role="status" className="mt-5 rounded-xl border border-emerald-400 bg-emerald-100 p-4 text-sm text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200">
            <p className="font-semibold">Invitación creada: <span className="font-mono tracking-wider">{formatearCodigo(creada.codigo)}</span></p>
            <p className="mt-2 break-all rounded-lg bg-panel px-3 py-2 text-tinta">{enlaceCreada}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <BotonCopiar texto={enlaceCreada} variante="primario">Copiar enlace</BotonCopiar>
              <BotonCopiar texto={textoCreada}>Copiar mensaje de WhatsApp</BotonCopiar>
              <a href={enlaceDeWhatsApp(textoCreada)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-linea bg-panel px-4 py-1.5 font-titulo text-sm font-bold text-tinta hover:bg-realce">
                Abrir WhatsApp
              </a>
            </div>
            <p className="mt-3 text-xs">El código completo también queda en la lista de abajo.</p>
          </div>
        )}
      </Tarjeta>

      <Tarjeta className="p-5 md:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Invitaciones creadas</h2>
        {lista == null ? (
          <p className="mt-3 text-sm text-suave">Cargando…</p>
        ) : lista.length === 0 ? (
          <p className="mt-3 text-sm text-suave">Todavía no creaste ninguna invitación.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linea">
            {lista.map((inv) => {
              const est = estadoDeInvitacion(inv, ahora || Date.parse(inv.creada));
              const et = ETIQUETA[est];
              const enlace = enlaceDeInvitacion(inv.codigo);
              return (
                <li key={inv.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-base font-semibold tracking-wider">{formatearCodigo(inv.codigo)}</span>
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${et.clases}`}>{et.texto}</span>
                    <span className="text-sm text-suave">{nombreDePlanInvitado(inv)}{inv.marcas && inv.reel ? " · con reel" : ""}</span>
                  </div>
                  <p className="mt-1 break-words text-sm text-suave">
                    {[inv.nota, inv.email].filter(Boolean).join(" · ") || "Sin nota"}
                    {` · ${inv.diasPrueba} días de prueba`}
                  </p>
                  <p className="mt-1 text-sm">
                    {est === "usada"
                      ? `Usada por ${inv.usadaPor ?? inv.cuentaId ?? "una cuenta"}${inv.usadaEn ? ` el ${fechaCorta(inv.usadaEn)}` : ""}`
                      : est === "revocada"
                        ? `Revocada${inv.revocadaEn ? ` el ${fechaCorta(inv.revocadaEn)}` : ""}`
                        : `${est === "vencida" ? "Venció" : "Vence"} el ${fechaCorta(inv.vence)}`}
                  </p>
                  {est === "pendiente" || est === "vencida" ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {est === "pendiente" && <BotonCopiar texto={enlace}>Copiar enlace</BotonCopiar>}
                      {est === "pendiente" && <BotonCopiar texto={mensajeDeWhatsApp(inv, enlace)} variante="sutil">Copiar mensaje</BotonCopiar>}
                      {est === "pendiente" && revocando !== inv.id && (
                        <Boton variante="sutil" disabled={!puedeEscribir || ocupado} onClick={() => setRevocando(inv.id)}>Revocar</Boton>
                      )}
                    </div>
                  ) : null}
                  {revocando === inv.id && (
                    <div role="alertdialog" aria-label="Confirmar revocación" className={`mt-2 ${AVISO_ROJO}`}>
                      <p>¿Revocar esta invitación? Quien tenga el enlace ya no podrá crear una cuenta.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Boton variante="primario" disabled={ocupado} onClick={() => void revocar(inv.id)}>Sí, revocar</Boton>
                        <Boton variante="secundario" onClick={() => setRevocando(null)}>No</Boton>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
