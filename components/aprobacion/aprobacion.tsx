"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EditorDiseno } from "@/components/editor/editor-diseno";
import { Asistente } from "@/components/aprobacion/asistente";
import { Confirmacion } from "@/components/confirmacion";
import { Cumplimiento } from "@/components/cumplimiento";
import { MarcoInstagram } from "@/components/instagram/marco";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import {
  Boton,
  CAMPO,
  COLOR_ESTADO,
  Encabezado,
  EtiquetaEstado,
  EtiquetaFormato,
  Icono,
  Tarjeta,
} from "@/components/ui";
import { hayBloqueo, revisar } from "@/lib/cumplimiento";
import { fechaCorta, fechaLarga } from "@/lib/fechas";
import { guionDe, tienePlacas } from "@/lib/piezas";
import { porRevisar, type Pieza } from "@/lib/tipos";

type Modo = null | "asistente" | "descartar";

export function Aprobacion() {
  const { listo, estudio } = useEstudio();
  return listo && estudio ? <Bandeja key={estudio.id} /> : null;
}

function Bandeja() {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const pedida = useSearchParams().get("pieza");
  const corregirPedido = useSearchParams().get("corregir") === "1";
  // Si la pieza pedida ya no está por revisar (p. ej. una aprobada), se abre en «Todas».
  const [verTodas, setVerTodas] = useState(() => {
    const p = piezas.find((x) => x.id === pedida);
    return !!p && !porRevisar(p);
  });
  const [elegida, setElegida] = useState<string | null>(pedida);
  const [modo, setModo] = useState<Modo>(() => {
    const p = piezas.find((x) => x.id === pedida);
    return corregirPedido && p && p.estado !== "publicada" && p.estado !== "descartada" && !tienePlacas(p) ? "asistente" : null;
  });
  // Hay pedidos al asistente sin guardar; al cambiar de pieza se pregunta antes de perderlos.
  const [sucio, setSucio] = useState(false);
  const [yendoA, setYendoA] = useState<{ id: string | null } | null>(null);
  const [editandoDiseno, setEditandoDiseno] = useState(false);
  const [comentario, setComentario] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  // La barra de acciones flota abajo en el celular; si apilada tapa más del 30 % de la pantalla
  // (letra del sistema agrandada), pasa a ser parte de la página, debajo de la pieza.
  const barraRef = useRef<HTMLDivElement>(null);
  const [suelta, setSuelta] = useState(false);
  useEffect(() => {
    const medir = () => {
      const el = barraRef.current;
      if (!el || suelta) return;
      if (getComputedStyle(el).position === "fixed" && el.offsetHeight > window.innerHeight * 0.3) setSuelta(true);
    };
    const alCambiar = () => {
      setSuelta(false);
      medir();
    };
    medir();
    window.addEventListener("resize", alCambiar);
    return () => window.removeEventListener("resize", alCambiar);
  });

  const pendientes = useMemo(() => piezas.filter(porRevisar), [piezas]);
  const lista = verTodas ? piezas : pendientes;
  const pieza = lista.find((p) => p.id === elegida) ?? lista[0] ?? null;
  const alertas = useMemo(
    () => (pieza ? revisar(pieza.contenido, estudio?.rubro) : []),
    [pieza, estudio?.rubro],
  );
  // Solo las alertas que bloquean impiden aprobar; las que avisan se muestran pero dejan seguir.
  const bloquea = hayBloqueo(alertas);

  if (!estudio) return null;

  const posicion = pieza ? lista.findIndex((p) => p.id === pieza.id) : -1;
  const revisable = !!pieza && porRevisar(pieza);

  const corregible = !!pieza && pieza.estado !== "publicada" && pieza.estado !== "descartada" && !tienePlacas(pieza);

  function irA(id: string | null) {
    setElegida(id);
    setModo(null);
    setComentario("");
    setSucio(false);
  }

  function elegir(id: string | null) {
    if (modo === "asistente" && sucio) setYendoA({ id });
    else irA(id);
  }

  // Después de decidir, pasa a la siguiente pieza por revisar.
  function siguienteDe(actual: Pieza) {
    const resto = pendientes.filter((p) => p.id !== actual.id);
    const despues = resto.find(
      (p) => p.fecha + p.hora >= actual.fecha + actual.hora,
    );
    elegir((despues ?? resto[0])?.id ?? null);
  }

  function aprobar() {
    if (!pieza || bloquea) return;
    guardarPieza({ ...pieza, estado: "aprobada" }, "aprobada");
    setAviso(
      `¡Listo! “${pieza.tema}” sale el ${fechaCorta(pieza.fecha)} a las ${pieza.hora}. Ya la tenés en Entrega.`,
    );
    if (!verTodas) siguienteDe(pieza);
  }

  function descartar() {
    if (!pieza) return;
    const motivo = comentario.trim();
    guardarPieza(
      { ...pieza, estado: "descartada", comentario: motivo || undefined },
      "descartada",
      motivo || undefined,
    );
    setAviso(`Descartaste “${pieza.tema}”.`);
    if (verTodas) elegir(pieza.id);
    else siguienteDe(pieza);
  }

  const selector = (
    <div className="flex rounded-xl border border-linea bg-panel p-1 text-sm font-medium">
      {[
        { todas: false, nombre: `Para revisar (${pendientes.length})` },
        { todas: true, nombre: "Todas" },
      ].map((o) => (
        <button
          key={o.nombre}
          type="button"
          aria-pressed={verTodas === o.todas}
          onClick={() => {
            setVerTodas(o.todas);
            elegir(null);
          }}
          className={`min-h-11 md:min-h-9 rounded-lg px-3.5 transition ${verTodas === o.todas ? "bg-tinta text-fondo" : "text-suave hover:text-tinta"}`}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <Encabezado
        titulo="Aprobación"
        descripcion="Nada se publica sin tu visto bueno. Revisá cada pieza como se vería en Instagram."
      >
        <div className="lg:hidden">{selector}</div>
      </Encabezado>

      {aviso && (
        <p
          aria-live="polite"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-realce px-4 py-3 text-sm animate-[aparecer_.3s_ease-out]"
        >
          {aviso}
          <button
            type="button"
            onClick={() => setAviso(null)}
            aria-label="Cerrar aviso"
            className="text-suave hover:text-tinta"
          >
            <Icono nombre="cerrar" className="size-4" />
          </button>
        </p>
      )}

      {!pieza ? (
        <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-linea px-6 py-16 text-center">
          <div>
            <Icono
              nombre="aprobar"
              className="mx-auto size-8 text-emerald-600"
            />
            <p className="mt-3 font-medium">No queda nada por revisar</p>
            <p className="mt-1 text-sm text-suave">
              Cuando haya piezas nuevas van a aparecer acá.
            </p>
            <Link
              href={`/${estudio.slug}/calendario`}
              className="mt-5 inline-flex min-h-10 items-center rounded-xl border border-linea bg-panel px-4 text-sm font-medium hover:bg-realce"
            >
              Ir al calendario
            </Link>
          </div>
        </div>
      ) : (
        <div className={`grid grid-cols-1 gap-6 lg:items-start ${modo === "asistente" ? "" : "lg:grid-cols-[300px_minmax(0,1fr)]"}`}>
          {/* Con el asistente abierto la lista se oculta: la pieza y el chat usan todo el ancho. */}
          <aside className={`hidden max-h-[calc(100dvh-7rem)] flex-col gap-3 overflow-y-auto lg:sticky lg:top-6 ${modo === "asistente" ? "" : "lg:flex"}`}>
            {selector}
            <nav aria-label="Piezas" className="flex flex-col gap-1.5">
              {lista.map((p) => {
                const activa = p.id === pieza.id;
                const conAlerta =
                  porRevisar(p) &&
                  hayBloqueo(revisar(p.contenido, estudio.rubro));
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-current={activa}
                    onClick={() => elegir(p.id)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      activa
                        ? "border-tinta/30 bg-panel shadow-sm"
                        : "border-transparent hover:bg-realce"
                    }`}
                  >
                    {/* Marco vertical fijo: historias y reels lo llenan y los posts quedan centrados. */}
                    <span className="flex aspect-[9/16] w-12 shrink-0 items-center justify-center">
                      <Miniatura estudio={estudio} pieza={p} className="rounded-md" />
                    </span>
                    <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-xs text-suave">
                      <span
                        className={`size-2 rounded-full ${COLOR_ESTADO[p.estado].punto}`}
                      />
                      <span className="first-letter:uppercase">
                        {fechaCorta(p.fecha)}
                      </span>
                      <Icono nombre={p.formato} className="ml-auto size-4" />
                      {conAlerta && (
                        <Icono
                          nombre="alerta"
                          className="size-4 text-red-600"
                        />
                      )}
                    </span>
                    <span className="mt-1 block text-sm font-medium leading-snug">
                      {p.tema}
                    </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div>
            <div className={`mb-4 items-center justify-between gap-3 lg:hidden ${modo === "asistente" ? "hidden" : "flex"}`}>
              <Boton
                onClick={() => elegir(lista[posicion - 1].id)}
                disabled={posicion <= 0}
                aria-label="Pieza anterior"
                className="px-3"
              >
                <Icono nombre="izquierda" className="size-4" />
              </Boton>
              <span className="text-sm text-suave tabular-nums">
                {posicion + 1} de {lista.length}
              </span>
              <Boton
                onClick={() => elegir(lista[posicion + 1].id)}
                disabled={posicion >= lista.length - 1}
                aria-label="Pieza siguiente"
                className="px-3"
              >
                <Icono nombre="derecha" className="size-4" />
              </Boton>
            </div>

            {modo === "asistente" && corregible ? (
              <Asistente
                key={pieza.id}
                editando={pieza}
                textoInicial={alertas.length > 0 ? "Sacar las frases marcadas por el chequeo de cumplimiento" : ""}
                alCambiarSucio={setSucio}
                alCerrar={() => {
                  setModo(null);
                  setSucio(false);
                }}
                alGuardar={(id) => {
                  setSucio(false);
                  setModo(null);
                  setVerTodas(false);
                  setElegida(id);
                  setAviso("Guardamos los cambios. Revisala y, si te gusta, aprobala.");
                }}
              />
            ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
              <div>
                <MarcoInstagram estudio={estudio} pieza={pieza} />
              </div>

              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <EtiquetaEstado estado={pieza.estado} />
                    <EtiquetaFormato formato={pieza.formato} />
                    {pieza.version > 1 && (
                      <span className="text-xs text-suave">
                        Versión {pieza.version}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-xl font-semibold leading-snug tracking-tight">
                    {pieza.tema}
                  </h2>
                  <p className="mt-1 text-sm text-suave first-letter:uppercase">
                    {pieza.area} · {fechaLarga(pieza.fecha)}, {pieza.hora} h
                  </p>
                </div>

                {pieza.comentario && (
                  <p className="rounded-xl bg-realce px-4 py-3 text-sm">
                    <span className="block text-xs text-suave">
                      {pieza.estado === "descartada"
                        ? "Motivo del descarte"
                        : "Cambios que pediste"}
                    </span>
                    {pieza.comentario}
                  </p>
                )}

                {revisable && <Cumplimiento alertas={alertas} />}

                <Tarjeta className="p-5">
                  <h3 className="text-sm font-semibold">
                    Texto de la publicación
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                    {pieza.contenido.texto}
                  </p>
                  <p className="mt-3 text-sm text-sky-700 dark:text-sky-400">
                    {pieza.contenido.hashtags.join(" ")}
                  </p>
                  {(pieza.formato === "reel" ||
                    pieza.formato === "historia") && (
                    <>
                      <h3 className="mt-5 text-sm font-semibold">Guion</h3>
                      <ol className="mt-2 flex flex-col gap-2 text-sm leading-relaxed">
                        {guionDe(pieza).map((linea) => (
                          <li key={linea}>{linea}</li>
                        ))}
                      </ol>
                    </>
                  )}
                </Tarjeta>

                {revisable && modo === null && (
                  <div ref={barraRef} className={`${suelta ? "" : "fixed "}inset-x-3 bottom-[calc(var(--nav-h,4.25rem)+0.5rem)] z-20 rounded-2xl border border-linea bg-panel/95 p-2 shadow-lg shadow-black/10 backdrop-blur max-[480px]:[@media(max-height:560px)]:static max-[480px]:[@media(max-height:560px)]:shadow-none md:sticky md:bottom-4 md:inset-x-auto md:rounded-2xl md:p-2.5`}>
                    <div className="@container">
                    <div className="flex flex-wrap gap-2">
                    <Boton
                      onClick={() => setModo("descartar")}
                      className="min-w-fit flex-1 !px-3"
                    >
                      Descartar
                    </Boton>
                    {corregible && (
                      <Boton onClick={() => setModo("asistente")} className="min-w-fit flex-1 !px-3">
                        <Icono nombre="generar" className="size-4" />
                        Corregir con el asistente
                      </Boton>
                    )}
                    {corregible && (
                      <Boton onClick={() => setEditandoDiseno(true)} className="min-w-fit flex-1 !px-3">
                        <Icono nombre="editar" className="size-4" />
                        Editar diseño
                      </Boton>
                    )}
                    <Boton
                      variante="primario"
                      onClick={aprobar}
                      disabled={bloquea}
                      title={
                        bloquea
                          ? "No se puede aprobar hasta corregir las alertas"
                          : undefined
                      }
                      className="order-first min-w-fit basis-full !px-3 @md:order-none @md:basis-0 @md:flex-1"
                    >
                      <Icono nombre="check" className="size-4" />
                      Aprobar
                    </Boton>
                    </div>
                    </div>
                  </div>
                )}

                {revisable && modo === "descartar" && (
                  <Tarjeta className="p-5">
                    <label className="block">
                      <span className="mb-1.5 block text-sm font-semibold">¿Por qué la descartás? (opcional)</span>
                      <textarea
                        autoFocus
                        rows={3}
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        placeholder="Queda anotado en el historial"
                        className={CAMPO}
                      />
                    </label>
                    <div className="mt-4 flex gap-2">
                      <Boton onClick={() => setModo(null)}>Cancelar</Boton>
                      <Boton variante="primario" className="flex-1" onClick={descartar}>
                        Descartar pieza
                      </Boton>
                    </div>
                  </Tarjeta>
                )}

                {/* Deja lugar para la barra de acciones fija del celular. */}
                {revisable && modo === null && (
                  <div className="h-12 md:hidden" />
                )}

                {!revisable && (
                  <p className="text-sm text-suave">
                    {pieza.estado === "aprobada"
                      ? "Ya aprobaste esta pieza. "
                      : pieza.estado === "publicada"
                        ? "Esta pieza ya se publicó."
                        : "Esta pieza fue descartada."}
                    {pieza.estado === "aprobada" && (
                      <Link
                        href={`/${estudio.slug}/entrega`}
                        className="font-medium text-tinta underline underline-offset-4"
                      >
                        Ver en Entrega
                      </Link>
                    )}
                  </p>
                )}

                {!revisable && corregible && (
                  <div className="flex flex-col items-start gap-2">
                    <div className="flex flex-wrap gap-2">
                      <Boton onClick={() => setModo("asistente")}>
                        <Icono nombre="generar" className="size-4" />
                        Corregir con el asistente
                      </Boton>
                      <Boton onClick={() => setEditandoDiseno(true)}>
                        <Icono nombre="editar" className="size-4" />
                        Editar diseño
                      </Boton>
                    </div>
                    <p className="text-xs text-suave">Si la cambiás, vuelve a «Para revisar» y sale de Entrega hasta que la apruebes de nuevo.</p>
                  </div>
                )}
              </div>
            </div>
            )}
          </div>
        </div>
      )}
      {yendoA && (
        <Confirmacion
          titulo="¿Salir sin guardar?"
          confirmar="Salir sin guardar"
          cancelar="Seguir corrigiendo"
          onConfirmar={() => {
            irA(yendoA.id);
            setYendoA(null);
          }}
          onCerrar={() => setYendoA(null)}
        >
          Los cambios que pediste en la conversación todavía no se guardaron.
        </Confirmacion>
      )}
      {editandoDiseno && pieza && (
        <EditorDiseno pieza={pieza} onCerrar={() => setEditandoDiseno(false)} />
      )}
    </>
  );
}
