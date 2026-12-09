"use client";

import { AvisoPrueba } from "@/components/aviso-prueba";
import { BotonSuscribir } from "@/components/perfil/suscripcion";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEstudio } from "@/components/proveedor-datos";
import { EVENTO_RECORRIDO, Recorrido } from "@/components/recorrido/recorrido";
import { GuiaDePantalla } from "@/components/recorrido/guia";
import { LogoEstudio } from "@/components/piezas/base";
import { cupoDeMarcas } from "@/components/marcas/cupo";
import { WHATSAPP } from "@/components/landing/contenido";
import { LogoPlataforma, usePlataforma } from "@/components/plataforma";
import { plataformaDeCuenta, PLATAFORMAS } from "@/lib/plataforma";
import { Icono } from "@/components/ui";
import { esDueno } from "@/lib/admin/es-dueno";
import { cerrarSesionCompleta } from "@/lib/auth";
import { PLANES, porRevisar, type Estudio } from "@/lib/tipos";

const SECCIONES = [
  { ruta: "perfil", nombre: "Perfil de la marca", corto: "Perfil", icono: "perfil" },
  { ruta: "calendario", nombre: "Calendario", corto: "Calendario", icono: "calendario" },
  { ruta: "aprobacion", nombre: "Aprobación", corto: "Aprobar", icono: "aprobar" },
  { ruta: "entrega", nombre: "Entrega", corto: "Entrega", icono: "entrega" },
  { ruta: "resumen", nombre: "Resumen", corto: "Resumen", icono: "resumen" },
  { ruta: "historial", nombre: "Historial", corto: "Historial", icono: "historial" },
  { ruta: "ajustes", nombre: "Ajustes", corto: "Ajustes", icono: "ajustes" },
];

function Marca({ estudio, tamanio = 36 }: { estudio: Estudio; tamanio?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-[10px]"
      style={{ width: tamanio, height: tamanio, background: estudio.logo.tipo === "imagen" && !estudio.logo.src ? "var(--realce)" : estudio.colores.primario, color: "#fff" }}
    >
      {estudio.logo.tipo === "imagen" && !estudio.logo.src ? null : estudio.logo.tipo === "imagen" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={estudio.logo.src} alt="" className="size-full object-contain p-1" />
      ) : (
        <LogoEstudio estudio={estudio} alto={tamanio * 0.56} color="#fff" soloSimbolo />
      )}
    </span>
  );
}

function SelectorEstudio({ estudio, seccion }: { estudio: Estudio; seccion: string }) {
  const { estudios } = useEstudio();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [abierto]);

  // Solo el plan Multimarcas lleva varias marcas: en los demás planes la cuenta es una sola
  // y no hay nada que elegir, así que se muestra la marca sin desplegable.
  if (!estudio.marcasContratadas) {
    return (
      <div className="flex w-full items-center gap-3 rounded-xl p-2 pr-3">
        <Marca estudio={estudio} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{estudio.nombre}</span>
          <span className="block truncate text-xs text-suave">{estudio.bajada}</span>
        </span>
      </div>
    );
  }

  const cupo = cupoDeMarcas(estudio, estudios);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="flex w-full items-center gap-3 rounded-xl border border-linea bg-panel p-2 pr-3 text-left transition hover:bg-realce"
      >
        <Marca estudio={estudio} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{estudio.nombre}</span>
          <span className="block truncate text-xs text-suave">{estudio.bajada}</span>
        </span>
        <Icono nombre="abajo" className="size-4 text-suave" />
      </button>

      {abierto && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 min-w-60 rounded-xl border border-linea bg-panel p-1.5 shadow-xl shadow-black/10">
          <p className="px-2.5 pb-1 pt-1.5 text-xs text-suave">Cambiar de cuenta</p>
          {estudios.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => {
                setAbierto(false);
                router.push(`/${e.slug}/${seccion}`);
              }}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-realce"
            >
              <Marca estudio={e} tamanio={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{e.nombre}</span>
                <span className="block truncate text-xs text-suave">{e.bajada}</span>
              </span>
              {e.id === estudio.id && <Icono nombre="check" className="size-4" />}
            </button>
          ))}
          <div className="mt-1 border-t border-linea pt-1">
            {cupo.completo ? (
              <div className="rounded-lg p-2 text-sm text-suave">
                <span className="flex items-center gap-3 opacity-60">
                  <Icono nombre="mas" className="size-4" />
                  Agregar marca ({cupo.usadas} de {cupo.incluidas})
                </span>
                <span className="mt-1 block pl-7 text-xs">
                  Tu plan incluye {cupo.incluidas} marcas.{" "}
                  {WHATSAPP && !estudio.revendedor ? (
                    <a
                      href={enlaceSumarMarcas(cupo.incluidas)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-tinta underline underline-offset-2"
                    >
                      Escribinos para sumar más
                    </a>
                  ) : (
                    "Escribinos para sumar más"
                  )}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAbierto(false);
                  router.push(`/${estudio.slug}/marcas/nueva`);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-sm font-medium hover:bg-realce"
              >
                <Icono nombre="mas" className="size-4" />
                Agregar marca ({cupo.usadas} de {cupo.incluidas})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                window.dispatchEvent(new Event(EVENTO_RECORRIDO));
              }}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-sm text-suave hover:bg-realce hover:text-tinta"
            >
              <Icono nombre="comentario" className="size-4" />
              Ayuda: recorrido guiado
            </button>
            <button
              type="button"
              onClick={() => void cerrarSesionCompleta()}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-sm text-suave hover:bg-realce hover:text-tinta"
            >
              <Icono nombre="salir" className="size-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function BotonTema() {
  function alternar() {
    const raiz = document.documentElement;
    const tema = raiz.dataset.theme === "dark" ? "light" : "dark";
    raiz.dataset.theme = tema;
    try {
      localStorage.setItem("posty:tema", tema);
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label="Cambiar entre modo claro y oscuro"
      className="grid size-10 place-items-center rounded-xl text-suave transition hover:bg-realce hover:text-tinta"
    >
      <Icono nombre="luna" className="size-5 dark:hidden" />
      <Icono nombre="sol" className="hidden size-5 dark:block" />
    </button>
  );
}

// Lo que ve el cliente cuando el dueño de Posty suspendió su cuenta.

function enlaceSumarMarcas(incluidas: number) {
  const mensaje = `Hola, tengo el plan Multimarcas con ${incluidas} marcas y quiero sumar más.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}

// Marca blanca (`revendedor`): sin pago por Mercado Pago ni WhatsApp de Posty; lo resuelve quien le dio el acceso.
function CuentaSuspendida({ nombre, cuentaId, revendedor }: { nombre: string; cuentaId: string; revendedor?: string }) {
  const mensaje = `Hola, la cuenta ${nombre} figura suspendida en Posty. ¿Me pueden ayudar a reactivarla?`;
  if (revendedor) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
        <LogoPlataforma className="h-10 w-auto self-start" />
        <h1 className="mt-8 text-3xl font-bold tracking-tight">Esta cuenta está en pausa</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-suave">
          Pausamos el acceso al panel de <strong className="font-semibold text-tinta">{nombre}</strong>. Si fue un error o querés
          reactivarla, comunicate con quien te dio el acceso.
        </p>
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <LogoPlataforma className="h-10 w-auto self-start" />
      <h1 className="mt-8 text-3xl font-bold tracking-tight">Esta cuenta está en pausa</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-suave">
        Pausamos el acceso al panel de <strong className="font-semibold text-tinta">{nombre}</strong>. Si fue un error o querés
        reactivarla, escribinos y lo resolvemos.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <BotonSuscribir cuentaId={cuentaId} etiqueta="Pagar y reactivar con Mercado Pago" />
        {WHATSAPP && (
          <a
            href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-coral px-5 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
          >
            Escribinos por WhatsApp
          </a>
        )}
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-linea bg-panel px-5 font-titulo text-sm font-bold hover:bg-realce"
        >
          Volver a la portada
        </Link>
      </div>
    </main>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { listo, estudio, piezas } = useEstudio();
  // El servidor dice si quien mira es el dueño de Posty (null mientras responde).
  const [dueno, setDueno] = useState<boolean | null>(null);
  // Alto real de la barra inferior (cambia si se apila en dos filas): lo usan el margen de la página y la barra de Aprobación.
  const barraRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = barraRef.current;
    if (!el) return;
    const medir = () =>
      document.documentElement.style.setProperty("--nav-h", `${el.offsetHeight}px`);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  });
  useEffect(() => {
    let vigente = true;
    esDueno()
      .then((valor) => vigente && setDueno(valor))
      .catch(() => vigente && setDueno(false));
    return () => {
      vigente = false;
    };
  }, []);
  // Marca blanca: cada cuenta se ve solo en el dominio de su plataforma (el dueño de Posty la ve en cualquiera).
  // Solo en los dominios reales: en la compu y en las vistas previas de Vercel no se redirige.
  const plataforma = usePlataforma();
  const destino = estudio ? plataformaDeCuenta(estudio.revendedor) : plataforma;
  const fueraDeLugar =
    destino.id !== plataforma.id &&
    typeof window !== "undefined" &&
    Object.values(PLATAFORMAS).some((p) => p.dominio.replace(/^www\./, "") === window.location.hostname.replace(/^www\./, ""));
  useEffect(() => {
    if (fueraDeLugar && dueno === false) window.location.replace(`https://${destino.dominio}${window.location.pathname}`);
  }, [fueraDeLugar, dueno, destino.dominio]);
  const avisos: Record<string, number> = {
    aprobacion: piezas.filter(porRevisar).length,
    entrega: piezas.filter((p) => p.estado === "aprobada").length,
  };
  const seccion = usePathname().split("/")[2] ?? "calendario";

  // Mientras cargan los datos se dibuja la página vacía, sin desmontar la ruta.
  if (!listo) return <div className="min-h-dvh">{children}</div>;

  if (!estudio) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <h1 className="text-2xl font-semibold tracking-tight">No encontramos esa cuenta</h1>
        <p className="mt-3 text-suave">Puede que el enlace esté mal escrito.</p>
        <Link href="/cambel/calendario" className="toque mt-6 text-sm font-medium underline underline-offset-4">
          Ir a la demo
        </Link>
      </main>
    );
  }

  if (fueraDeLugar && dueno !== true) return <div className="min-h-dvh" />;

  const suspendida = estudio.estado === "suspendida";
  if (suspendida && dueno !== true) {
    // Mientras se consulta, no se muestra el panel para que no aparezca un instante.
    return dueno === null ? <div className="min-h-dvh" /> : <CuentaSuspendida nombre={estudio.nombre} cuentaId={estudio.id} revendedor={estudio.revendedor} />;
  }

  return (
    <div className="min-h-dvh md:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-linea bg-panel p-4 md:flex">
        <div className="px-1 pb-4 pt-1">
          <LogoPlataforma className="h-9 w-auto" />
        </div>
        <SelectorEstudio estudio={estudio} seccion={seccion} />
        <Link
          href={`/${estudio.slug}/perfil#plan`}
          className="mt-2 flex items-center justify-between rounded-xl px-3 py-2 text-xs text-suave hover:bg-realce hover:text-tinta"
        >
          <span>
            Plan <strong className="font-semibold text-tinta">{PLANES[estudio.plan].nombre}</strong>
          </span>
          <Icono nombre="flecha" className="size-3.5" />
        </Link>
        <nav className="mt-4 flex flex-col gap-1">
          {SECCIONES.map((s) => {
            const activa = s.ruta === seccion;
            return (
              <Link
                key={s.ruta}
                href={`/${estudio.slug}/${s.ruta}`}
                aria-current={activa ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  activa ? "bg-realce text-tinta" : "text-suave hover:bg-realce/60 hover:text-tinta"
                }`}
              >
                <Icono nombre={s.icono} className={`size-5 ${activa ? "text-coral-profundo" : ""}`} />
                {s.nombre}
                {avisos[s.ruta] > 0 && (
                  <span className="ml-auto rounded-full bg-sol px-2 py-0.5 text-xs font-bold tabular-nums text-sobre-coral">
                    {avisos[s.ruta]}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          {dueno && (
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-coral-profundo transition hover:bg-realce"
            >
              <Icono nombre="izquierda" />
              Volver a Administración
            </Link>
          )}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(EVENTO_RECORRIDO))}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-suave transition hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="comentario" />
            Ayuda: recorrido guiado
          </button>
          <button
            type="button"
            onClick={() => void cerrarSesionCompleta()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-suave transition hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="salir" />
            Cerrar sesión
          </button>
          <div className="flex items-center justify-end">
            <BotonTema />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-linea bg-fondo/90 px-4 py-2.5 backdrop-blur md:hidden">
        <LogoPlataforma solo className="size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <SelectorEstudio estudio={estudio} seccion={seccion} />
        </div>
        <BotonTema />
        <button
          type="button"
          aria-label="Cerrar sesión"
          onClick={() => void cerrarSesionCompleta()}
          className="grid size-10 place-items-center rounded-xl text-suave transition hover:bg-realce hover:text-tinta"
        >
          <Icono nombre="salir" />
        </button>
      </header>

      {/* Aprobación usa más ancho: lista, pieza y chat juntos no entran en 1152 px. */}
      <main className={`mx-auto px-4 pb-[calc(var(--nav-h,4.25rem)+3.5rem)] pt-6 md:px-10 md:pb-12 md:pt-10 ${seccion === "aprobacion" ? "max-w-[1480px]" : "max-w-6xl"}`}>
        {dueno && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-sol/30 px-4 py-3 text-sm"
          >
            <span>
              {suspendida
                ? "Esta cuenta está suspendida: solo la ves vos, como administrador."
                : `Estás viendo la cuenta de ${estudio.nombre} como administrador.`}
            </span>
            <Link href="/admin" className="font-titulo font-bold underline underline-offset-4">
              Volver a Administración
            </Link>
          </div>
        )}
        {estudio.estado === "prueba" && dueno === false && <AvisoPrueba estudio={estudio} />}
        {estudio.estado === "prueba" && (
          <p role="status" className="mb-6 rounded-2xl bg-realce px-4 py-2.5 text-sm text-suave">
            Tu cuenta está en prueba: los reels y los fondos con IA se habilitan cuando se active.
          </p>
        )}
        <GuiaDePantalla estudio={estudio} seccion={seccion} automatico={dueno === false} />
        {children}
      </main>

      <nav ref={barraRef} className="@container fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {/* Una sola fila: cada botón ocupa lo que pide su texto y se reparten lo que sobra. Si no entran (celulares muy
            angostos), pasan a una segunda fila en vez de cortar el texto. */}
        <div className="flex flex-wrap">
        {SECCIONES.map((s) => {
          const activa = s.ruta === seccion;
          return (
            <Link
              key={s.ruta}
              href={`/${estudio.slug}/${s.ruta}`}
              aria-current={activa ? "page" : undefined}
              className={`flex min-h-14 min-w-fit flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-xs font-medium ${
                activa ? "text-tinta" : "text-suave"
              }`}
            >
              <span className="relative">
                <Icono nombre={s.icono} />
                {avisos[s.ruta] > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-sol px-1 text-xs font-bold leading-4 text-sobre-coral">
                    {avisos[s.ruta]}
                  </span>
                )}
              </span>
              {s.corto}
            </Link>
          );
        })}
        </div>
      </nav>
      {/* La administración que mira una cuenta ajena no lo ve solo (y no lo marca como visto). */}
      <Recorrido estudio={estudio} automatico={dueno === false} />
    </div>
  );
}
