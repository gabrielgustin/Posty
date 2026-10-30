"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { clasesBoton, Falta } from "@/components/landing/base";
import { PRECIOS } from "@/components/landing/contenido";
import {
  formatoPesos,
  MARCAS_BASE,
  MARCAS_MAXIMAS,
  MARCAS_MINIMAS,
  POR_MARCA_EXTRA,
  PRECIO_POR_MARCA,
  PRECIO_REEL_POR_MARCA,
  precioCm,
} from "@/lib/precios";
import { Icono } from "@/components/ui";
import { Selector } from "@/components/selector";
import {
  armarEstudio,
  DATOS_VACIOS,
  planDeLaMarca,
  finDeLaPrueba,
  procesarPago,
  slugLibre,
  validar,
  type DatosAlta,
  type PlanElegido,
} from "@/lib/alta";
import { crearAcceso } from "@/lib/accesos";
import { PasoDebito } from "@/components/perfil/suscripcion";
import { fechaLarga } from "@/lib/mp/aviso";
import { crearCuentaEnBase, cuentaDeLaSesion, guardarAltaPendiente, registrarse, registroReal, retomarAlta } from "@/lib/auth";
import { LanzamientoCerrado } from "@/components/alta/cerrado";
import {
  formatearCodigo,
  mensajeDeErrorAlta,
  normalizarCodigo,
  registroEstaAbierto,
  validarInvitacion,
  type Invitacion,
} from "@/lib/invitaciones";
import { registrarAlta } from "@/lib/admin/almacen";
import { repositorio } from "@/lib/datos";
import { urlCorta } from "@/lib/sitio";
import { PLANES, RUBROS, type Plan } from "@/lib/tipos";

type Paso = "plan" | "marca" | "pago" | "debito" | "listo";

const PASOS: { id: Exclude<Paso, "listo">; nombre: string }[] = [
  { id: "plan", nombre: "Plan" },
  { id: "marca", nombre: "Tu marca" },
  { id: "pago", nombre: "Tu cuenta" },
  { id: "debito", nombre: "Débito automático" },
];

const OPCIONES: { id: PlanElegido; nombre: string; resumen: string }[] = [
  { id: "inicial", nombre: PLANES.inicial.nombre, resumen: PLANES.inicial.resumen },
  { id: "avanzado", nombre: PLANES.avanzado.nombre, resumen: `${PLANES.avanzado.resumen}. Sumá tus propias fotos a las piezas.` },
  {
    id: "community-manager",
    nombre: "Agencia",
    resumen: "Una cuenta por cada marca que llevás, todas desde el mismo panel.",
  },
];

const resumenInvitacion = (d: DatosAlta) =>
  d.plan === "community-manager"
    ? `Tu invitación incluye Multimarcas, ${d.marcas} marcas${d.reel ? " con reel" : ""}`
    : `Tu invitación incluye ${PLANES[d.plan].nombre}`;

const nombreDelPlan = (plan: PlanElegido) => OPCIONES.find((o) => o.id === plan)?.nombre ?? "";
const precioDe = (plan: PlanElegido, marcas = MARCAS_MINIMAS, reel = false) =>
  plan === "community-manager" ? formatoPesos(precioCm(marcas, undefined, undefined, reel)) : PRECIOS[plan];

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] text-tinta outline-none transition placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

function Campo({
  etiqueta,
  error,
  ayuda,
  children,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-medium">
      {etiqueta}
      {children}
      {ayuda && !error && <span className="mt-1.5 block text-[13px] font-normal text-suave">{ayuda}</span>}
      {error && (
        <span role="alert" className="mt-1.5 block text-[13px] font-medium text-[var(--coral-profundo)]">
          {error}
        </span>
      )}
    </label>
  );
}

function Indicador({ paso }: { paso: Paso }) {
  const actual = PASOS.findIndex((p) => p.id === paso);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3" aria-label="Progreso de la inscripción">
      {PASOS.map((p, i) => {
        const hecho = i < actual;
        const activo = i === actual;
        return (
          <li key={p.id} className="flex min-w-fit flex-1 items-center gap-2" aria-current={activo ? "step" : undefined}>
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                hecho || activo ? "bg-tinta text-fondo" : "border border-linea bg-panel text-suave"
              }`}
            >
              {hecho ? <Icono nombre="check" className="size-3.5" /> : i + 1}
            </span>
            <span className={`whitespace-nowrap text-sm ${activo ? "font-semibold" : "text-suave"}`}>{p.nombre}</span>
            {i < PASOS.length - 1 && <span className={`h-px flex-1 ${hecho ? "bg-tinta" : "bg-linea"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

export function Alta({
  planInicial,
  marcasIniciales,
  reelInicial = false,
  invitacionInicial = "",
  pasoInicial,
}: {
  planInicial: PlanElegido;
  marcasIniciales?: number;
  reelInicial?: boolean;
  invitacionInicial?: string;
  pasoInicial?: "debito"; // /alta?paso=debito: vuelve de confirmar el correo y falta el débito
}) {
  const [paso, setPaso] = useState<Paso>(pasoInicial === "debito" ? "debito" : "plan");
  const [datos, setDatos] = useState<DatosAlta>({
    ...DATOS_VACIOS,
    plan: planInicial,
    reel: planInicial === "community-manager" && reelInicial,
    marcas: Number.isFinite(marcasIniciales)
      ? Math.min(Math.max(Math.round(marcasIniciales as number), MARCAS_MINIMAS), MARCAS_MAXIMAS)
      : MARCAS_MINIMAS,
  });
  // Los errores se muestran recién después del primer intento y se van solos al corregir.
  const [intentado, setIntentado] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [errorPago, setErrorPago] = useState("");
  const [creada, setCreada] = useState<{ slug: string; nombre: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [emailRepetido, setEmailRepetido] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  // Lanzamiento cerrado: con la base real, sin una invitación válida no se crea la cuenta.
  const [codigo, setCodigo] = useState(formatearCodigo(invitacionInicial));
  const [inv, setInv] = useState<Invitacion | null>(null);
  const [validando, setValidando] = useState(registroReal && normalizarCodigo(invitacionInicial).length > 0);
  // Registro abierto: null = todavía no se sabe. Con el registro abierto no hace falta invitación.
  const [abierto, setAbierto] = useState<boolean | null>(registroReal ? null : false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);

  // Al cambiar de paso el foco va al título, para que se anuncie en lectores de pantalla.
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    titulo.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [paso]);

  async function usarCodigo(texto: string) {
    setValidando(true);
    const r = await validarInvitacion(texto);
    setInv(r);
    if (r.estado === "valida" && r.plan) {
      setDatos((d) => ({
        ...d,
        plan: r.plan!,
        marcas: r.plan === "community-manager" ? Math.min(Math.max(r.marcas ?? MARCAS_MINIMAS, MARCAS_MINIMAS), MARCAS_MAXIMAS) : d.marcas,
        reel: r.plan === "community-manager" && r.reel === true,
        email: r.emailFijo ?? d.email,
      }));
    }
    setValidando(false);
  }

  useEffect(() => {
    if (pasoInicial !== "debito") return;
    void cuentaDeLaSesion()
      .then((slug) => (slug ? (setCreada({ slug, nombre: "" }), setPaso("debito")) : (window.location.href = "/ingresar")))
      .catch(() => setPaso("plan"));
    // Solo al abrir el enlace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (registroReal) void registroEstaAbierto().then(setAbierto);
  }, []);

  useEffect(() => {
    if (registroReal && normalizarCodigo(invitacionInicial)) void Promise.resolve().then(() => usarCodigo(invitacionInicial));
    // Solo al abrir el enlace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invitada = registroReal && inv?.estado === "valida";
  const verificando = registroReal && !invitada && abierto === null && paso !== "debito";
  const bloqueado = registroReal && !invitada && abierto !== true && paso !== "debito";
  // Con el registro abierto solo cuenta el código si es una invitación válida: uno viejo o mal escrito no debe frenar el alta.
  const codigoUsado = invitada ? codigo : "";
  const emailFijo = invitada ? inv?.emailFijo : undefined;

  const cambiar = <K extends keyof DatosAlta>(clave: K, valor: DatosAlta[K]) =>
    setDatos((d) => ({ ...d, [clave]: valor }));

  const errores = useMemo(() => {
    const e: ReturnType<typeof validar> = intentado ? validar(datos) : {};
    if (emailRepetido && !e.email) e.email = "Ya hay una cuenta con ese email. Ingresá desde Iniciar sesión.";
    return e;
  }, [intentado, datos, emailRepetido]);
  const planMarca: Plan = planDeLaMarca(datos);

  async function continuarMarca() {
    setIntentado(true);
    if (Object.keys(validar(datos)).length > 0) return;
    // Una cuenta por email: si ya existe una, se manda a ingresar en vez de crear otra.
    const email = datos.email.trim().toLowerCase();
    const repetida = (await repositorio.listarEstudios()).some((e) => e.contacto.email.trim().toLowerCase() === email);
    if (repetida) {
      setEmailRepetido(true);
      return;
    }
    setEmailRepetido(false);
    setPaso("pago");
  }

  async function suscribirme() {
    setProcesando(true);
    setErrorPago("");
    try {
      if (registroReal) {
        // Cuenta real: primero la persona se registra y después se cobra.
        const registro = await registrarse(datos.email, datos.clave);
        if (registro.estado === "ya-existe") {
          // Alta a medias: si es la misma persona (misma contraseña) y no tiene cuenta, se la crea ahora.
          const retomada = await retomarAlta(datos, codigoUsado);
          if (!retomada) {
            setEmailRepetido(true);
            setPaso("marca");
            return;
          }
          await procesarPago({ plan: planMarca, email: datos.email.trim() });
          setCreada({ slug: retomada, nombre: datos.nombre.trim() });
          setPaso("debito");
          return;
        }
        if (registro.estado === "error") throw new Error("registro");
        await procesarPago({ plan: planMarca, email: datos.email.trim() });
        if (registro.estado === "confirmar-email") {
          guardarAltaPendiente(datos, codigoUsado);
          setPendiente(true);
          setPaso("listo");
          return;
        }
        const slug = await crearCuentaEnBase(datos, codigoUsado);
        setCreada({ slug, nombre: datos.nombre.trim() });
        setPaso("debito");
        return;
      }

      await procesarPago({ plan: planMarca, email: datos.email.trim() });
      const existentes = (await repositorio.listarEstudios()).map((e) => e.slug);
      const slug = slugLibre(datos.nombre, existentes);
      await repositorio.guardarEstudio(armarEstudio(datos, slug));
      // En ventanas privadas el navegador puede no guardar: se verifica antes de avisar que está lista.
      const guardada = (await repositorio.listarEstudios()).some((e) => e.slug === slug);
      if (!guardada) throw new Error("sin almacenamiento");
      await crearAcceso(slug, datos.email, datos.clave);
      registrarAlta(slug);
      setCreada({ slug, nombre: datos.nombre.trim() });
      setPaso("listo");
    } catch (error) {
      setErrorPago(
        registroReal
          ? mensajeDeErrorAlta(error) ||
              "No pudimos crear tu cuenta. Revisá que el email sea válido y probá de nuevo en un momento."
          : "No pudimos guardar tu cuenta en este navegador. Probá desde una ventana normal, no una privada.",
      );
    } finally {
      setProcesando(false);
    }
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar: la dirección queda visible para copiarla a mano.
    }
  }

  const precio = precioDe(datos.plan, datos.marcas, datos.reel);
  const tituloClase = "text-balance text-2xl tracking-tight outline-none md:text-[32px] md:leading-[1.15]";

  return (
    <main className="landing min-h-dvh">
      <header className="border-b border-linea">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-5">
          <Link href="/" aria-label="Posty, volver al inicio" className="toque inline-flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-8 w-auto" />
          </Link>
          {paso !== "listo" && paso !== "debito" && !bloqueado && (
            <Link href="/ingresar" className="toque gap-1 text-sm text-suave transition hover:text-tinta">
              ¿Ya tenés cuenta? <span className="font-semibold text-tinta">Iniciar sesión</span>
            </Link>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        {verificando && <div className="min-h-[40dvh]" aria-busy="true" />}

        {bloqueado && !verificando && (
          <LanzamientoCerrado
            titulo={titulo}
            estado={inv ? inv.estado : "sin-codigo"}
            codigo={codigo}
            validando={validando}
            onCodigo={setCodigo}
            onValidar={() => void usarCodigo(codigo)}
          />
        )}

        {!bloqueado && paso !== "listo" && <Indicador paso={paso} />}

        {/* PASO 1 · PLAN */}
        {!bloqueado && paso === "plan" && (
          <section className="mt-10">
            <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
              Elegí tu plan
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-suave">
              Es una suscripción mensual. Podés cambiar de plan más adelante.
            </p>

            {invitada && (
              <div className="mt-8 rounded-2xl border border-tinta bg-panel p-5 ring-2 ring-tinta/10">
                <p className="titulo text-lg">{resumenInvitacion(datos)}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-suave">
                  Tu plan ya viene definido por la invitación: no hace falta elegir nada.
                </p>
              </div>
            )}

            <div role="radiogroup" aria-label="Plan" className={`mt-8 flex flex-col gap-3 ${invitada ? "hidden" : ""}`}>
              {OPCIONES.map((o) => {
                const elegido = datos.plan === o.id;
                const p = precioDe(o.id, datos.marcas, datos.reel);
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={elegido}
                    onClick={() => cambiar("plan", o.id)}
                    className={`flex flex-wrap items-start gap-x-4 gap-y-2 rounded-2xl border bg-panel p-5 text-left transition ${
                      elegido ? "border-tinta shadow-lg shadow-black/5 ring-2 ring-tinta/10" : "border-linea hover:border-tinta/40"
                    }`}
                  >
                    <span
                      className={`mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 ${
                        elegido ? "border-tinta" : "border-linea"
                      }`}
                    >
                      {elegido && <span className="size-2.5 rounded-full bg-tinta" />}
                    </span>
                    <span className="min-w-[min(10rem,calc(100%-2.25rem))] flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="titulo text-lg">{o.nombre}</span>
                        {o.id === "avanzado" && (
                          <span className="rounded-full bg-[var(--sol)] px-2.5 py-0.5 text-xs font-semibold text-tinta">
                            El más completo
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-[15px] leading-relaxed text-suave">{o.resumen}</span>
                    </span>
                    <span className="ml-auto shrink-0 text-right text-sm">
                      {p ? (
                        <>
                          <span className="titulo block text-lg">{p}</span>
                          <span className="text-suave">{o.id === "community-manager" ? `${datos.marcas} marcas · por mes` : "por mes"}</span>
                        </>
                      ) : (
                        <Falta>precio</Falta>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {!invitada && datos.plan === "community-manager" && (
              <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-linea bg-panel p-4">
                <div>
                  <p className="text-[15px] font-semibold">¿Cuántas marcas llevás?</p>
                  <p className="text-sm text-suave">
                    Hasta {MARCAS_BASE} marcas, {formatoPesos(PRECIO_POR_MARCA)} cada una. Desde la {MARCAS_BASE + 1}ª, {formatoPesos(POR_MARCA_EXTRA)} más por marca. Máximo {MARCAS_MAXIMAS}.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Una marca menos"
                    disabled={datos.marcas <= MARCAS_MINIMAS}
                    onClick={() => cambiar("marcas", datos.marcas - 1)}
                    className="grid size-10 place-items-center rounded-full border border-linea text-lg font-bold hover:border-tinta disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="titulo w-6 text-center text-xl" aria-live="polite">
                    {datos.marcas}
                  </span>
                  <button
                    type="button"
                    aria-label="Una marca más"
                    disabled={datos.marcas >= MARCAS_MAXIMAS}
                    onClick={() => cambiar("marcas", datos.marcas + 1)}
                    className="grid size-10 place-items-center rounded-full border border-linea text-lg font-bold hover:border-tinta disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {!invitada && datos.plan === "community-manager" && (
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-linea bg-panel p-4">
                <input
                  type="checkbox"
                  checked={datos.reel}
                  onChange={(e) => cambiar("reel", e.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-[var(--coral)]"
                />
                <span className="text-[15px]">
                  <span className="block font-semibold">Sumar 1 reel por mes en cada marca</span>
                  <span className="text-sm text-suave">
                    + {formatoPesos(PRECIO_REEL_POR_MARCA)} por mes por cada marca. Cada marca incluye 2 publicaciones y 3
                    historias por semana.
                  </span>
                </span>
              </label>
            )}

            <button type="button" onClick={() => setPaso("marca")} className={`${clasesBoton("primario")} mt-8 w-full md:w-auto`}>
              Continuar
              <Icono nombre="flecha" className="size-4" />
            </button>
          </section>
        )}

        {/* PASO 2 · TU MARCA */}
        {!bloqueado && paso === "marca" && (
          <section className="mt-10">
            <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
              Contanos de tu marca
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-suave">
              Con esto armamos tu espacio. Después lo completás y lo afinás desde tu perfil.
            </p>

            <div className="mt-8 max-w-xl">
              <form
                className="flex flex-col gap-5"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  continuarMarca();
                }}
              >
                <Campo etiqueta="Nombre de tu marca" error={errores.nombre}>
                  <input
                    className={CAMPO}
                    value={datos.nombre}
                    onChange={(e) => cambiar("nombre", e.target.value)}
                    autoComplete="organization"
                    placeholder="Ej.: Lumbre"
                  />
                </Campo>

                <Campo etiqueta="¿A qué se dedica?" error={errores.rubro}>
                  <Selector
                    valor={datos.rubro}
                    onCambio={(rubro) => cambiar("rubro", rubro)}
                    placeholder="Elegí un rubro"
                    ariaLabel="¿A qué se dedica?"
                    opciones={RUBROS.map((r) => ({ valor: r, etiqueta: r }))}
                  />
                </Campo>

                <Campo etiqueta="Tu email" error={errores.email} ayuda="Acá te escribimos por tu cuenta.">
                  <input
                    className={CAMPO}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={datos.email}
                    readOnly={Boolean(emailFijo)}
                    onChange={(e) => {
                      setEmailRepetido(false);
                      cambiar("email", e.target.value);
                    }}
                    placeholder="vos@tumarca.com"
                  />
                </Campo>

                <Campo
                  etiqueta="Elegí una contraseña"
                  error={errores.clave}
                  ayuda="Con tu email y esta contraseña entrás a tu panel."
                >
                  <input
                    className={CAMPO}
                    type="password"
                    autoComplete="new-password"
                    value={datos.clave}
                    onChange={(e) => cambiar("clave", e.target.value)}
                  />
                </Campo>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Campo etiqueta="Instagram (opcional)" error={errores.instagram}>
                    <input
                      className={CAMPO}
                      value={datos.instagram}
                      onChange={(e) => cambiar("instagram", e.target.value)}
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="@tumarca"
                    />
                  </Campo>
                  <Campo etiqueta="WhatsApp (opcional)" error={errores.whatsapp}>
                    <input
                      className={CAMPO}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={datos.whatsapp}
                      onChange={(e) => cambiar("whatsapp", e.target.value)}
                      placeholder="351 555 0000"
                    />
                  </Campo>
                </div>

                <Campo
                  etiqueta="Tu sitio web (opcional)"
                  error={errores.web}
                  ayuda="Si tenés sitio, después Posty lo puede leer para ayudarte a completar tu perfil."
                >
                  <input
                    className={CAMPO}
                    inputMode="url"
                    autoComplete="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={datos.web}
                    onChange={(e) => cambiar("web", e.target.value)}
                    placeholder="tusitio.com.ar"
                  />
                </Campo>

                <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                  <button type="button" onClick={() => setPaso("plan")} className={clasesBoton("secundario")}>
                    Volver
                  </button>
                  <button type="submit" className={`${clasesBoton("primario")} sm:flex-1`}>
                    Continuar
                    <Icono nombre="flecha" className="size-4" />
                  </button>
                </div>
              </form>

            </div>
          </section>
        )}

        {/* PASO 3 · PAGO */}
        {!bloqueado && paso === "pago" && (
          <section className="mt-10">
            <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
              Revisá y empezá tu mes gratis
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-suave">Un último vistazo. Hoy no pagás nada.</p>

            <div className="mt-8 rounded-2xl border border-linea bg-panel p-6">
              <dl className="grid gap-4 text-[15px] sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-suave">Marca</dt>
                  <dd className="mt-0.5 font-semibold">{datos.nombre.trim()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-suave">Rubro</dt>
                  <dd className="mt-0.5 font-semibold">{datos.rubro}</dd>
                </div>
                <div>
                  <dt className="text-sm text-suave">Email</dt>
                  <dd className="mt-0.5 break-all font-semibold">{datos.email.trim()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-suave">Plan</dt>
                  <dd className="mt-0.5 font-semibold">
                    {nombreDelPlan(datos.plan)}
                    {datos.plan === "community-manager" && (
                      <span className="font-normal text-suave">
                        {" "}
                        · {datos.marcas} marcas{datos.reel ? ", con 1 reel por mes en cada una" : ""}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 border-t border-linea pt-5">
                <span className="text-sm text-suave">Hoy pagás</span>
                <span className="titulo text-3xl tracking-tight">{formatoPesos(0)}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
                <span className="text-sm text-suave">Después de tu mes gratis, por mes</span>
                {precio ? (
                  <span className="font-semibold">{precio}</span>
                ) : (
                  <Falta>precio del plan {nombreDelPlan(datos.plan)}</Falta>
                )}
              </div>
            </div>

            <p className="mt-4 rounded-xl bg-[var(--sol)]/35 px-4 py-3 text-[14px] leading-relaxed">
              <strong>Tu primer mes es gratis.</strong> En el último paso activás el débito automático por Mercado Pago, pero
              no se te cobra nada hasta el {fechaLarga(finDeLaPrueba())}. Si te das de baja antes, no pagás nada. Sin
              permanencia.
            </p>

            <label className="mt-5 flex items-start gap-3 text-[14px] leading-relaxed">
              <input
                type="checkbox"
                checked={acepto}
                onChange={(e) => setAcepto(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[var(--coral)]"
              />
              <span>
                Leí y acepto los{" "}
                <Link href="/terminos" target="_blank" className="font-semibold underline underline-offset-4">
                  Términos y condiciones
                </Link>{" "}
                y la{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold underline underline-offset-4">
                  Política de privacidad
                </Link>
                .
              </span>
            </label>

            {errorPago && (
              <p role="alert" className="mt-4 rounded-xl bg-[var(--coral)]/15 px-4 py-3 text-sm">
                {errorPago}
              </p>
            )}

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <button type="button" disabled={procesando} onClick={() => setPaso("marca")} className={`${clasesBoton("secundario")} disabled:opacity-50`}>
                Volver
              </button>
              <button
                type="button"
                disabled={procesando || !acepto}
                onClick={suscribirme}
                className={`${clasesBoton("primario")} disabled:opacity-70 sm:flex-1`}
              >
                {procesando ? "Armando tu espacio…" : "Crear mi cuenta gratis"}
              </button>
            </div>
          </section>
        )}

        {/* PASO 4 · CONFIRMAR EL EMAIL */}
        {paso === "listo" && pendiente && !creada && (
          <section className="mt-6 text-center md:mt-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--sol)]">
              <Icono nombre="check" className="size-7" />
            </span>
            <h1 ref={titulo} tabIndex={-1} className={`${tituloClase} mt-6`}>
              Revisá tu email para confirmar tu cuenta
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-[16px] leading-relaxed text-suave">
              Te mandamos un mensaje a <strong className="text-tinta">{datos.email.trim()}</strong>. Tocá el enlace y después
              ingresá con tu email y tu contraseña: tu espacio se arma en ese momento.
            </p>
            <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed">
              Después te falta <strong>un último paso de 1 minuto</strong>: activar el débito automático. No se cobra nada
              hasta el {fechaLarga(finDeLaPrueba())}.
            </p>
            <Link href="/ingresar" className={`${clasesBoton("primario")} mt-10`}>
              Ir a iniciar sesión
              <Icono nombre="flecha" className="size-4" />
            </Link>
          </section>
        )}

        {/* PASO 4 · DÉBITO AUTOMÁTICO */}
        {!bloqueado && paso === "debito" && (
          <section className="mt-6 text-center md:mt-10">
            <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
              Último paso: activá tu débito automático
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-[16px] leading-relaxed text-suave">
              Tu cuenta ya está creada. Dejalo listo ahora y tu contenido nunca se corta cuando termine el mes gratis.
            </p>
            {creada ? (
              <PasoDebito cuentaId={creada.slug} emailSugerido={datos.email.trim() || undefined} alMasTarde={() => setPaso("listo")} />
            ) : (
              <div className="min-h-[30dvh]" aria-busy="true" />
            )}
          </section>
        )}

        {/* PASO 5 · LISTO */}
        {paso === "listo" && creada && (
          <section className="mt-6 text-center md:mt-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--sol)]">
              <Icono nombre="check" className="size-7" />
            </span>
            <h1 ref={titulo} tabIndex={-1} className={`${tituloClase} mt-6`}>
              ¡Listo{creada.nombre ? `, ${creada.nombre}` : ""}! Tu espacio ya está armado.
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-[16px] leading-relaxed text-suave">
              Entrá a tu perfil, completalo y pedí tu primer mes de contenido. Tu mes gratis llega hasta el{" "}
              {finDeLaPrueba().split("-").reverse().join("/")}.
            </p>

            <div className="mx-auto mt-8 max-w-md rounded-2xl border border-linea bg-panel p-5 text-left">
              <p className="text-sm text-suave">Tu dirección</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate rounded-lg bg-realce px-3 py-2 text-[15px] font-semibold">
                  {urlCorta(`/${creada.slug}`)}
                </span>
                <button
                  type="button"
                  onClick={() => copiar(`https://${urlCorta(`/${creada.slug}`)}`)}
                  className={clasesBoton("secundario", "chico")}
                >
                  {copiado ? "¡Copiada!" : "Copiar"}
                </button>
              </div>
            </div>

            <ol className="mx-auto mt-8 grid max-w-2xl gap-4 text-left sm:grid-cols-3">
              {[
                ["Completá tu perfil", "Logo, voz y temas: cuanto más completo, mejor el contenido."],
                ["Armá tu primer mes", "Con un clic generamos las piezas que corresponden a tu plan."],
                ["Revisá y publicá", "Aprobás cada pieza y la descargás lista para subir."],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-2xl border border-linea bg-panel p-4">
                  <span className="text-sm font-semibold text-suave">{String(i + 1).padStart(2, "0")}</span>
                  <p className="mt-1 font-semibold">{t}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-suave">{d}</p>
                </li>
              ))}
            </ol>

            <Link href={`/${creada.slug}/perfil`} className={`${clasesBoton("primario")} mt-10`}>
              Entrar a mi panel
              <Icono nombre="flecha" className="size-4" />
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
