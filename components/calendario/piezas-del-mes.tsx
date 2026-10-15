"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Cumplimiento } from "@/components/cumplimiento";
import { MarcoInstagram } from "@/components/instagram/marco";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, Icono } from "@/components/ui";
import { revisar } from "@/lib/cumplimiento";
import { copiar, descargarTodo, descripcionDe } from "@/lib/exportar";
import { fechaCorta } from "@/lib/fechas";
import { pedirContenido } from "@/lib/ia/cliente";
import { memoriaDe } from "@/lib/memoria";
import { FORMATOS, porRevisar, type Pieza } from "@/lib/tipos";
import type { Armado } from "./armado";
import { MediosDeLaPieza } from "./medios-de-la-pieza";
import { VentanaDelMes } from "./ventana-del-mes";

// Paso 3 de "Completar el mes": las piezas van apareciendo una por una a medida que se arman.
// Cada una se puede aprobar o ajustar con un pedido. Al final se descarga todo, listo para publicar.

// Pedidos rápidos: cambian la información, el tono o la forma, nunca el tema (ya está pensado en el mes).
const AJUSTES = [
  "Hacelo más corto",
  "Más cercano",
  "Agregá un ejemplo práctico",
  "Otro título",
  "Explicalo más simple",
  "Otro cierre",
];

// Pedidos que parecen cambiar el tema de la pieza.
const CAMBIA_TEMA = /\b(otro tema|cambi\w*\s+(el\s+)?tema|sobre otra cosa|habl\w*\s+(de|sobre)\s+otr|que sea sobre|en vez de hablar)\b/i;

export function PiezasDelMes({
  armado,
  medios,
  onReintentar,
  onCerrar,
  onTerminar,
}: {
  armado: Armado;
  medios: boolean;
  onReintentar(): void;
  onCerrar(): void;
  onTerminar(): void;
}) {
  const { estudio, piezas, guardarPieza, anotar } = useEstudio();
  const [elegida, setElegida] = useState<string | null>(null);
  // Lo que se está escribiendo para una pieza; al pasar a otra pieza se descarta solo.
  const [borrador, setBorrador] = useState<{ id: string | null; texto: string; tema: boolean; error: string | null }>({
    id: null,
    texto: "",
    tema: false,
    error: null,
  });
  const [rehaciendo, setRehaciendo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [bajando, setBajando] = useState<string | null>(null);


  // Las tareas en orden, con la pieza que ya se armó (si se armó).
  const filas = useMemo(
    () =>
      armado.tareas.map((t) => {
        const id = armado.hechas[t.clave];
        return { tarea: t, pieza: id ? (piezas.find((p) => p.id === id) ?? null) : null, lista: id !== undefined };
      }),
    [armado, piezas],
  );
  const listas = filas.filter((f) => f.pieza).map((f) => f.pieza!);
  const total = filas.filter((f) => !(f.lista && !f.pieza)).length;
  const terminado = !armado.enCurso && filas.every((f) => f.lista);
  const fondos = armado.fondos;
  const textosListos = filas.every((f) => f.lista);
  const creandoFondos = armado.enCurso && textosListos && fondos.total > 0;
  const porAprobar = listas.filter((p) => porRevisar(p));
  const aprobadas = listas.filter((p) => p.estado === "aprobada");

  // Mientras no se elija otra, se muestra la primera pieza por revisar (o la última armada).
  const actual = listas.find((p) => p.id === elegida) ?? porAprobar[0] ?? listas.at(-1) ?? null;
  const indice = actual ? listas.findIndex((p) => p.id === actual.id) : -1;
  const alertas = actual && estudio ? revisar(actual.contenido, estudio.rubro) : [];

  const propio = borrador.id === (actual?.id ?? null);
  const pedido = propio ? borrador.texto : "";
  const confirmarTema = propio && borrador.tema;
  const error = (propio ? borrador.error : null) ?? errorGeneral;
  const escribir = (cambio: Partial<typeof borrador>) =>
    setBorrador((b) => ({ ...(b.id === (actual?.id ?? null) ? b : { texto: "", tema: false, error: null }), ...cambio, id: actual?.id ?? null }));
  const setPedido = (texto: string) => escribir({ texto });
  const setConfirmarTema = (tema: boolean) => escribir({ tema });
  const setError = (e: string | null) => escribir({ error: e });

  if (!estudio) return null;

  function irA(pieza: Pieza | undefined) {
    if (pieza) setElegida(pieza.id);
  }

  function siguientePorRevisar(despuesDe: Pieza) {
    const resto = porAprobar.filter((p) => p.id !== despuesDe.id);
    const posterior = resto.find((p) => listas.indexOf(p) > listas.indexOf(despuesDe));
    setElegida((posterior ?? resto[0])?.id ?? despuesDe.id);
  }

  function aprobar(pieza: Pieza) {
    if (revisar(pieza.contenido, estudio!.rubro).length > 0) return;
    guardarPieza({ ...pieza, estado: "aprobada" }, "aprobada");
    setAviso(`Aprobaste “${pieza.tema}”.`);
    siguientePorRevisar(pieza);
  }

  function aprobarTodas() {
    const sinAlertas = porAprobar.filter((p) => revisar(p.contenido, estudio!.rubro).length === 0);
    sinAlertas.forEach((p) => guardarPieza({ ...p, estado: "aprobada" }, "aprobada"));
    const quedan = porAprobar.length - sinAlertas.length;
    setAviso(
      quedan > 0
        ? `Aprobaste ${sinAlertas.length}. ${quedan === 1 ? "Queda 1 pieza" : `Quedan ${quedan} piezas`} con algo para corregir.`
        : `Aprobaste ${sinAlertas.length} ${sinAlertas.length === 1 ? "pieza" : "piezas"}.`,
    );
  }

  async function pedirCambio(texto: string, forzar = false) {
    if (!actual || rehaciendo) return;
    const limpio = texto.trim();
    if (!limpio) return;
    // Cambiar el tema puede repetir el de otra pieza del mes: se avisa antes.
    if (!forzar && CAMBIA_TEMA.test(limpio)) {
      setConfirmarTema(true);
      return;
    }
    setConfirmarTema(false);
    setRehaciendo(actual.id);
    setError(null);
    setAviso(null);
    try {
      const r = await pedirContenido(estudio!, {
        tema: actual.tema,
        formato: actual.formato,
        area: actual.area,
        comentario: limpio,
        anterior: actual.contenido,
        memoria: memoriaDe(piezas, actual.id),
      });
      guardarPieza(
        {
          ...actual,
          // La foto elegida para la portada se conserva al pedir cambios de texto.
          contenido: actual.contenido.imagen ? { ...r.contenido, imagen: actual.contenido.imagen } : r.contenido,
          estado: "cambios",
          comentario: limpio,
          version: actual.version + 1,
        },
        "cambios",
        limpio,
      );
      setPedido("");
      setAviso(r.aviso ?? "Listo, ya la cambiamos. Mirala de nuevo y aprobala si te gusta.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Uy, no pudimos cambiarla. Probá de nuevo.");
    } finally {
      setRehaciendo(null);
    }
  }

  function quitar(pieza: Pieza) {
    guardarPieza({ ...pieza, estado: "descartada" }, "descartada", "Quitada al armar el mes");
    setAviso(`Quitaste “${pieza.tema}” del mes.`);
    siguientePorRevisar(pieza);
  }

  async function bajarTodo() {
    setBajando(`Preparando 1 de ${aprobadas.length}…`);
    setErrorGeneral(null);
    try {
      await descargarTodo(estudio!, aprobadas, (hechas) =>
        setBajando(hechas < aprobadas.length ? `Preparando ${hechas + 1} de ${aprobadas.length}…` : "Armando el ZIP…"),
      );
      aprobadas.forEach((p) => anotar(p, "descargada", "Descarga del mes"));
    } catch (e) {
      setErrorGeneral(e instanceof Error ? e.message : "Uy, algo falló al armar el ZIP. Probá de nuevo.");
    } finally {
      setBajando(null);
    }
  }

  const usted = estudio.voz.trato === "usted";
  const listoTodo = terminado && porAprobar.length === 0 && listas.length > 0;

  return (
    <VentanaDelMes
      paso={3}
      ancha
      titulo={
        listoTodo
          ? "¡Tu mes está listo!"
          : creandoFondos
            ? `Creando los fondos: ${fondos.hechos} de ${fondos.total}`
            : terminado
              ? "Revisá tus piezas"
              : `Armando tus piezas: ${listas.length} de ${total}`
      }
      descripcion={
        listoTodo
          ? `Aprobaste ${aprobadas.length} ${aprobadas.length === 1 ? "pieza" : "piezas"}. Descargalas y publicalas en las fechas del calendario.`
          : "Mirá cada pieza a medida que sale: aprobala o pedí un cambio. Podés cerrar la ventana, se siguen armando."
      }
      onCerrar={onCerrar}
      etiquetaCerrar={armado.enCurso ? "Cerrar (se siguen armando)" : "Cerrar"}
      pie={
        listoTodo ? (
          <>
            <Link
              href={`/${estudio.slug}/entrega`}
              onClick={onTerminar}
              className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 font-titulo text-sm font-bold text-suave hover:bg-realce hover:text-tinta"
            >
              Ir a Entrega
            </Link>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Boton onClick={onTerminar}>Ver el calendario</Boton>
              <Boton variante="primario" className="min-h-12 sm:min-w-60" disabled={!!bajando || aprobadas.length === 0} onClick={bajarTodo}>
                <Icono nombre="subir" className="size-4 rotate-180" />
                {bajando ?? `Descargar todo (${aprobadas.length})`}
              </Boton>
            </div>
          </>
        ) : (
          <>
            <span className="text-sm text-suave">
              {aprobadas.length > 0 && `${aprobadas.length} ${aprobadas.length === 1 ? "aprobada" : "aprobadas"} · `}
              {porAprobar.length} por revisar
            </span>
            <Boton variante="primario" className="min-h-12 sm:min-w-60" disabled={porAprobar.length === 0 || !!rehaciendo} onClick={aprobarTodas}>
              <Icono nombre="check" className="size-4" />
              {armado.enCurso ? "Aprobar las que ya salieron" : "Aprobar todas"}
            </Boton>
          </>
        )
      }
    >
      <div className="h-1 bg-realce" aria-hidden="true">
        <div
          className="h-full bg-coral transition-all duration-700"
          style={{ width: `${total ? (listas.length / total) * 100 : 0}%` }}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Tira de piezas: arriba en el celular, a la izquierda en pantallas grandes. */}
        <nav
          aria-label="Piezas del mes"
          className="sin-barra flex shrink-0 gap-2 overflow-x-auto border-b border-linea p-3 lg:w-56 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r"
        >
          {filas.map(({ tarea, pieza, lista }) => {
            if (lista && !pieza) return null;
            const activa = pieza && actual?.id === pieza.id;
            const fecha = tarea.tipo === "idea" ? tarea.idea.fecha : tarea.historia.fecha;
            const formato = tarea.tipo === "idea" ? tarea.idea.formato : "historia";
            return (
              <button
                key={tarea.clave}
                type="button"
                disabled={!pieza}
                onClick={() => irA(pieza ?? undefined)}
                aria-current={activa ? "true" : undefined}
                className={`flex w-[4.75rem] shrink-0 flex-col gap-1 rounded-xl border p-1 text-left transition lg:w-full lg:flex-row lg:items-center lg:gap-2 lg:p-1.5 ${
                  activa ? "border-tinta ring-2 ring-tinta/15" : "border-linea hover:bg-realce"
                } ${pieza?.estado === "descartada" ? "opacity-40" : ""}`}
              >
                <span className="relative block aspect-[4/5] w-full shrink-0 overflow-hidden rounded-lg bg-realce lg:w-12">
                  {pieza ? (
                    <Miniatura estudio={estudio} pieza={pieza} />
                  ) : (
                    <span className={`block size-full ${armado.enCurso ? "animate-pulse" : ""}`} />
                  )}
                  {pieza?.estado === "aprobada" && (
                    <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-emerald-600 text-white">
                      <Icono nombre="check" className="size-3" />
                    </span>
                  )}
                </span>
                <span className="min-w-0 px-0.5 text-[11px] leading-tight">
                  <span className="flex items-center gap-1 text-suave">
                    <Icono nombre={formato} className="size-3 shrink-0" />
                    <span className="truncate">{fechaCorta(fecha).replace(/^[^,\s]+,?\s*/, "")}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 font-medium max-lg:hidden">
                    {pieza ? pieza.tema : armado.enCurso ? "Armando…" : "En espera"}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-7 sm:py-5">
          {armado.error && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-400/10 dark:text-red-200">
              <span>{armado.error}</span>
              <Boton onClick={onReintentar}>Seguir armando</Boton>
            </div>
          )}
          {aviso && !error && (
            <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
              {aviso}
            </p>
          )}

          {!actual ? (
            <div className="grid min-h-72 place-items-center text-center">
              <div>
                <span className="mx-auto grid size-12 animate-pulse place-items-center rounded-2xl bg-realce">
                  <Icono nombre="generar" className="size-6 text-coral" />
                </span>
                <p className="mt-3 font-semibold">Estamos escribiendo tu primera pieza…</p>
                <p className="mt-1 text-sm text-suave">Tarda unos segundos. Apenas esté, aparece acá.</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
              <div className={`relative mx-auto w-full max-w-[320px] lg:max-w-none ${rehaciendo === actual.id ? "animate-pulse" : ""}`}>
                <MarcoInstagram estudio={estudio} pieza={actual} />
                {fondos.pendientes.includes(actual.id) && (
                  <p className="mt-2 flex items-center gap-2 rounded-xl bg-realce px-3 py-2 text-xs text-suave" role="status">
                    <span className="size-2 shrink-0 animate-pulse rounded-full bg-coral" />
                    Estamos creando el fondo de esta portada…
                  </p>
                )}
              </div>

              <div className="min-w-0 space-y-4">
                <div>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-suave">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Icono nombre={actual.formato} className="size-3.5" />
                      {FORMATOS[actual.formato]}
                    </span>
                    · {fechaCorta(actual.fecha)} a las {actual.hora} · Pieza {indice + 1} de {total}
                  </p>
                  <h3 className="mt-1 text-lg font-bold leading-snug">{actual.tema}</h3>
                  {actual.estado === "aprobada" && (
                    <p className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      <Icono nombre="check" className="size-4" /> Aprobada
                    </p>
                  )}
                </div>

                <div className="rounded-2xl bg-realce/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-suave">Texto para la publicación</p>
                    <button
                      type="button"
                      onClick={() => void copiar(descripcionDe(actual)).then(() => setAviso("Copiaste el texto."))}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-suave hover:bg-panel hover:text-tinta"
                    >
                      <Icono nombre="copiar" className="size-3.5" /> Copiar
                    </button>
                  </div>
                  <p className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed">{actual.contenido.texto}</p>
                  {actual.contenido.hashtags.length > 0 && (
                    <p className="mt-2 text-sm text-suave">{actual.contenido.hashtags.join(" ")}</p>
                  )}
                </div>

                {alertas.length > 0 && <Cumplimiento alertas={alertas} />}

                {actual.estado !== "aprobada" && actual.estado !== "descartada" && (
                  <Boton
                    variante="primario"
                    className="min-h-12 w-full"
                    disabled={alertas.length > 0 || !!rehaciendo}
                    onClick={() => aprobar(actual)}
                  >
                    <Icono nombre="check" className="size-4" />
                    {alertas.length > 0 ? "Corregí lo marcado para aprobarla" : "Me gusta, aprobar"}
                  </Boton>
                )}

                {actual.estado !== "descartada" && (
                  <div className="rounded-2xl border border-linea p-3.5">
                    <p className="text-sm font-semibold">¿Querés cambiar algo?</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-suave">
                      {usted ? "Le recomendamos mantener el tema" : "Te recomendamos mantener el tema"}: ya está pensado
                      dentro de tu mes. Pedí cambios en la información, el tono, el título o el largo.
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {(alertas.length > 0 ? ["Corregí lo marcado por el chequeo", ...AJUSTES] : AJUSTES).map((a) => (
                        <button
                          key={a}
                          type="button"
                          disabled={!!rehaciendo}
                          onClick={() => void pedirCambio(a)}
                          className="rounded-full border border-linea px-3 py-1.5 text-[13px] hover:bg-realce disabled:opacity-40"
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                    <form
                      className="mt-2.5 flex items-end gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void pedirCambio(pedido);
                      }}
                    >
                      <textarea
                        rows={1}
                        value={pedido}
                        maxLength={600}
                        onChange={(e) => escribir({ texto: e.target.value, tema: false })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void pedirCambio(pedido);
                          }
                        }}
                        disabled={!!rehaciendo}
                        placeholder="Ej.: agregá que atendemos también los sábados"
                        aria-label="Pedido de cambio para esta pieza"
                        className={`${CAMPO} max-h-28 min-h-11 resize-none`}
                      />
                      <Boton type="submit" variante="primario" disabled={!pedido.trim() || !!rehaciendo} aria-label="Pedir el cambio" className="px-3.5">
                        <Icono nombre="enviar" className="size-4" />
                      </Boton>
                    </form>
                    {rehaciendo === actual.id && <p className="mt-2 text-sm text-suave">Cambiando la pieza…</p>}
                    {confirmarTema && (
                      <div className="mt-3 rounded-xl bg-sol/30 p-3 text-sm">
                        <p className="font-semibold">Parece que querés cambiar el tema</p>
                        <p className="mt-0.5 text-[13px] leading-snug">
                          Este tema ya está ubicado en tu mes y otro tema podría repetirse con una pieza que viene más
                          adelante. ¿Probamos cambiando solo la información?
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Boton variante="primario" onClick={() => void pedirCambio(`Mantené el tema y cambiá la información: ${pedido}`, true)}>
                            Mantener el tema
                          </Boton>
                          <Boton onClick={() => void pedirCambio(pedido, true)}>Cambiarlo igual</Boton>
                        </div>
                      </div>
                    )}
                    {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                  </div>
                )}

                {medios && actual.estado !== "descartada" && <MediosDeLaPieza key={actual.id} pieza={actual} />}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1">
                    <Boton variante="sutil" disabled={indice <= 0} onClick={() => irA(listas[indice - 1])} aria-label="Pieza anterior">
                      <Icono nombre="izquierda" className="size-4" /> Anterior
                    </Boton>
                    <Boton variante="sutil" disabled={indice >= listas.length - 1} onClick={() => irA(listas[indice + 1])} aria-label="Pieza siguiente">
                      Siguiente <Icono nombre="derecha" className="size-4" />
                    </Boton>
                  </div>
                  {actual.estado !== "descartada" && (
                    <button type="button" onClick={() => quitar(actual)} className="text-xs text-suave underline-offset-2 hover:text-red-600 hover:underline">
                      Quitar esta pieza del mes
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </VentanaDelMes>
  );
}

