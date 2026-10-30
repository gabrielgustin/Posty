"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Boton, CAMPO, Icono } from "@/components/ui";
import { Selector } from "@/components/selector";
import type { ContextoMes } from "@/lib/contexto-mes";
import { fechaCorta, semanasDelMes } from "@/lib/fechas";
import { PanelProgreso, porcentajeDe } from "@/components/progreso-ia";
import { consultarIA, pedirPropuesta, type AvanceIA } from "@/lib/ia/cliente";
import type { Reserva } from "@/lib/ia/planificar";
import type { Mensaje } from "@/lib/ia/tipos";
import type { Recuerdo } from "@/lib/memoria";
import type { Hueco } from "@/lib/planificador";
import {
  describirHistoria,
  MAX_ENFOQUE,
  MAX_INSTRUCCION,
  MAX_TEMA,
  ordenar,
  planDeHistorias,
  TIPOS_HISTORIA,
  type AjustesHistorias,
  type BaseHistoria,
  type HistoriaPlan,
  type Idea,
  type TipoHistoria,
} from "@/lib/propuesta";
import { VentanaDelMes } from "./ventana-del-mes";
import { FORMATOS, type Estudio } from "@/lib/tipos";

// Paso previo a armar las piezas del mes: la propuesta completa (qué sale, cuándo, en qué formato y
// con qué enfoque) en una ventana donde se ajusta a mano o pidiéndole cambios a la IA. Recién al
// aprobarla se redactan las piezas. Es una mezcla del generador (pedidos en lenguaje natural) y de
// Aprobación (revisar todo antes de que llegue al calendario).
// En el celular ocupa la pantalla entera; en pantallas grandes es una tarjeta centrada.

interface Propiedades {
  estudio: Estudio;
  anio: number;
  mes: number; // 0 a 11
  desde: string; // primera fecha disponible
  ideas: Idea[];
  // true: las ideas son el esqueleto sin IA y hay que pedir la primera propuesta al abrir.
  nueva: boolean;
  historias: Hueco[]; // huecos de historias del plan; cada una acompaña a una publicación
  // Publicaciones que ya estaban en el mes: también pueden tener historias que las acompañen.
  basesExtra: BaseHistoria[];
  ajustesIniciales: AjustesHistorias;
  contexto: ContextoMes | undefined;
  memoria: Recuerdo[];
  onCambio(ideas: Idea[], ajustes: AjustesHistorias): void;
  onAprobar(ideas: Idea[], historias: HistoriaPlan[]): void;
  onVolver(): void;
  onCerrar(): void;
}

interface Burbuja extends Mensaje {
  error?: boolean;
}

const SUGERENCIAS_INICIALES = ["Más contenido para conseguir consultas", "Más carruseles", "Mové las publicaciones a la mañana del lunes"];

export function PropuestaDelMes(props: Propiedades) {
  const { estudio, anio, mes, desde, nueva, historias, basesExtra, contexto, memoria, onCambio, onAprobar, onVolver, onCerrar } = props;
  const prefijo = `${anio}-${String(mes + 1).padStart(2, "0")}`;
  const usted = estudio.voz.trato === "usted";

  const [ideas, setIdeasCrudas] = useState<Idea[]>(() => ordenar(props.ideas));
  const [ajustes, setAjustes] = useState<AjustesHistorias>(props.ajustesIniciales);
  const [anteriores, setAnteriores] = useState<{ ideas: Idea[]; ajustes: AjustesHistorias }[]>([]);
  const [cambiadas, setCambiadas] = useState<Set<string>>(new Set());
  const [charla, setCharla] = useState<Burbuja[]>(() =>
    nueva
      ? []
      : [{ rol: "asistente", texto: usted ? "Retomamos la propuesta que estaba armando. Puede seguir ajustándola." : "Retomamos la propuesta que estabas armando. Podés seguir ajustándola." }],
  );
  const [sugerencias, setSugerencias] = useState<string[]>(nueva ? [] : SUGERENCIAS_INICIALES);
  // «Más ideas»: reservas que la IA trae en la misma llamada (sin gasto extra), para cambiar por una idea del mes.
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [verReservas, setVerReservas] = useState(false);
  const [cambiando, setCambiando] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState<"todo" | string | null>(nueva ? "todo" : null);
  // Lo que la IA va avanzando mientras arma o ajusta la propuesta.
  const [avance, setAvance] = useState<AvanceIA | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [ia, setIa] = useState<boolean | null>(null);
  const finCharla = useRef<HTMLDivElement>(null);
  const pedido = useRef(0);

  // Cada cambio queda guardado (para no perderlo si se cierra) y se puede deshacer.
  function aplicar(siguientes: Idea[], { resaltar, deshacible = true }: { resaltar: boolean; deshacible?: boolean }) {
    const ordenadas = ordenar(siguientes);
    if (resaltar) {
      const antes = new Map(ideas.map((i) => [i.id, JSON.stringify(i)]));
      setCambiadas(new Set(ordenadas.filter((i) => antes.get(i.id) !== JSON.stringify(i)).map((i) => i.id)));
    }
    if (deshacible) setAnteriores((h) => [...h.slice(-19), { ideas, ajustes }]);
    setIdeasCrudas(ordenadas);
    onCambio(ordenadas, ajustes);
  }

  function ajustarHistoria(id: string, valor: TipoHistoria | "quitada") {
    const siguientes = { ...ajustes, [id]: valor };
    setAnteriores((h) => [...h.slice(-19), { ideas, ajustes }]);
    setAjustes(siguientes);
    onCambio(ideas, siguientes);
  }

  function deshacer() {
    const previa = anteriores.at(-1);
    if (!previa) return;
    setAnteriores((h) => h.slice(0, -1));
    setIdeasCrudas(previa.ideas);
    setAjustes(previa.ajustes);
    setCambiadas(new Set());
    setEditando(null);
    onCambio(previa.ideas, previa.ajustes);
  }

  // `primera`: el pedido de la propuesta inicial al abrir la ventana. Esa ventana nace "pensando", así que
  // sin este permiso el pedido se descartaba solo y la pantalla se quedaba esperando para siempre.
  async function pedir(instruccion: string | undefined, foco: "todo" | string = "todo", primera = false) {
    const limpio = instruccion?.trim();
    if ((pensando && !primera) || (instruccion !== undefined && !limpio)) return;
    const n = ++pedido.current;
    const previa = charla.filter((m) => !m.error);
    if (limpio) setCharla((c) => [...c, { rol: "usuario", texto: limpio }]);
    setTexto("");
    setSugerencias([]);
    setEditando(null);
    setPensando(foco);
    try {
      const r = await pedirPropuesta(estudio, {
        mes: prefijo,
        desde,
        ideas,
        instruccion: limpio,
        charla: limpio ? previa.map(({ rol, texto }) => ({ rol, texto })) : undefined,
        contextoMes: contexto,
        memoria,
      }, (a) => n === pedido.current && setAvance(a));
      if (n === pedido.current) setAvance(null);
      if (n !== pedido.current) return;
      if (JSON.stringify(r.ideas) !== JSON.stringify(ideas)) aplicar(r.ideas, { resaltar: Boolean(limpio), deshacible: Boolean(limpio) });
      setCharla((c) => [...c, { rol: "asistente", texto: r.aviso ?? r.mensaje, error: Boolean(r.aviso) }]);
      setSugerencias(r.sugerencias.length ? r.sugerencias : limpio ? [] : SUGERENCIAS_INICIALES);
      if (r.reservas) setReservas(r.reservas);
    } catch (e) {
      if (n !== pedido.current) return;
      setAvance(null);
      setCharla((c) => [
        ...c,
        { rol: "asistente", texto: e instanceof Error ? e.message : "Uy, algo falló. Probá de nuevo.", error: true },
      ]);
    } finally {
      if (n === pedido.current) setPensando(null);
    }
  }

  // Al abrir: se consulta si hay IA y, si la propuesta es nueva, se pide la primera versión.
  useEffect(() => {
    let vigente = true;
    consultarIA().then((hay) => {
      if (!vigente) return;
      setIa(hay);
      if (nueva) {
        if (hay) void pedir(undefined, "todo", true);
        else {
          setPensando(null);
          setCharla([
            {
              rol: "asistente",
              texto: usted
                ? "Esta es la propuesta del mes con los temas de su perfil. Revísela y cambie lo que quiera antes de armar las piezas."
                : "Esta es la propuesta del mes con los temas de tu perfil. Revisala y cambiá lo que quieras antes de armar las piezas.",
            },
          ]);
        }
      }
    });
    return () => {
      vigente = false;
    };
    // Solo al abrir la ventana.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    finCharla.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [charla, pensando]);

  // El resaltado de lo que cambió se apaga solo después de unos segundos.
  useEffect(() => {
    if (cambiadas.size === 0) return;
    const reloj = setTimeout(() => setCambiadas(new Set()), 4000);
    return () => clearTimeout(reloj);
  }, [cambiadas]);

  // Cada historia acompaña a la publicación más cercana: se recalcula si cambian fechas o se quitan ideas.
  const plan = useMemo(() => planDeHistorias(historias, [...ideas, ...basesExtra], ajustes), [historias, ideas, basesExtra, ajustes]);
  const quitadas = Object.values(ajustes).filter((a) => a === "quitada").length;

  const semanas = useMemo(
    () =>
      semanasDelMes(anio, mes)
        .map((dias) => dias.filter((d): d is string => !!d))
        .map((dias) => {
          const filas = [
            ...ideas.filter((i) => dias.includes(i.fecha)).map((idea) => ({ fecha: idea.fecha, idea, historia: null })),
            ...plan.filter((h) => dias.includes(h.fecha)).map((historia) => ({ fecha: historia.fecha, idea: null, historia })),
          ].sort((a, b) => a.fecha.localeCompare(b.fecha) || Number(!!a.historia) - Number(!!b.historia));
          return { dias, filas, historias: filas.filter((f) => f.historia).length };
        })
        .filter((s) => s.dias.at(-1)! >= desde && s.filas.length > 0),
    [anio, mes, ideas, plan, desde],
  );
  const diasDisponibles = useMemo(
    () => semanasDelMes(anio, mes).flat().filter((d): d is string => !!d && d >= desde),
    [anio, mes, desde],
  );

  const publicaciones = ideas.filter((i) => i.formato !== "reel").length;
  const reels = ideas.filter((i) => i.formato === "reel").length;
  const total = ideas.length + plan.length;
  const ocupada = pensando !== null;
  const ultimo = charla.at(-1);
  const nombreDelMes = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(anio, mes, 1)));

  const resumen = [
    publicaciones > 0 && `${publicaciones} ${publicaciones === 1 ? "publicación" : "publicaciones"}`,
    reels > 0 && `${reels} reel`,
    plan.length > 0 && `${plan.length} ${plan.length === 1 ? "historia" : "historias"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <VentanaDelMes
      paso={2}
      titulo={`Tu propuesta para ${nombreDelMes}`}
      descripcion={
        ocupada && pensando === "todo" && charla.length === 0
          ? "Estamos armando la propuesta con todo lo que nos contaste…"
          : `${resumen}. ${usted ? "Ajústela a mano o pídale cambios al asistente" : "Ajustala a mano o pedile cambios al asistente"}; las piezas se arman cuando la apruebes.`
      }
      etiquetaCerrar="Cerrar (la propuesta queda guardada)"
      onCerrar={onCerrar}
      onEscape={() => {
        if (!editando) return false;
        setEditando(null);
        return true;
      }}
      pie={
        <>
          <div className="flex gap-1">
            <Boton variante="sutil" onClick={onVolver} disabled={ocupada}>
              <Icono nombre="izquierda" className="size-4" />
              Volver
            </Boton>
            <Boton variante="sutil" onClick={deshacer} disabled={ocupada || anteriores.length === 0}>
              <Icono nombre="rehacer" className="size-4 -scale-x-100" />
              Deshacer
            </Boton>
          </div>
          <Boton
            variante="primario"
            className="min-h-12 sm:min-w-60"
            disabled={ocupada || ideas.length === 0}
            onClick={() => onAprobar(ideas, plan)}
          >
            <Icono nombre="check" className="size-4" />
            Aprobar y armar {total} {total === 1 ? "pieza" : "piezas"}
          </Boton>
        </>
      }
    >

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-7 sm:py-5" aria-busy={ocupada}>
          {pensando === "todo" && charla.length === 0 ? (
            <div className="space-y-4">
              <PanelProgreso
                titulo="Armando tu propuesta del mes"
                porcentaje={porcentajeDe(avance?.tokens ?? 0, 120 + 170 * ideas.length, avance?.segundos ?? 0)}
                segundos={avance?.segundos ?? 0}
                pasos={[
                  { texto: "Leímos tu perfil y lo que nos contaste", estado: "hecho" },
                  {
                    texto: avance && avance.tokens > 0 ? "La IA está escribiendo tus temas y fechas" : "Conectando con la IA",
                    estado: "activo",
                  },
                  { texto: "Ordenar el calendario del mes", estado: "espera" },
                ]}
              />
              <Esqueleto filas={Math.max(2, Math.min(3, ideas.length))} />
            </div>
          ) : ideas.length === 0 ? (
            <div className="grid min-h-60 place-items-center rounded-2xl border border-dashed border-linea p-6 text-center">
              <div>
                <p className="font-semibold">Sacaste todas las publicaciones</p>
                <p className="mt-1 text-sm text-suave">Deshacé el último cambio o volvé a armar la propuesta.</p>
                <div className="mt-3 flex justify-center gap-2">
                  {anteriores.length > 0 && <Boton onClick={deshacer}>Deshacer</Boton>}
                  <Boton variante="sutil" onClick={onVolver}>
                    Volver a empezar
                  </Boton>
                </div>
              </div>
            </div>
          ) : (
            <ol className={`space-y-6 transition-opacity ${pensando === "todo" ? "opacity-55" : ""}`}>
              {semanas.map((s) => (
                <li key={s.dias[0]}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                    <h3 className="text-sm font-semibold">
                      Semana del {Number(s.dias[0].slice(8))} al {Number(s.dias.at(-1)!.slice(8))}
                    </h3>
                    <span className="text-xs text-suave">
                      {s.filas.length - s.historias > 0 && `${s.filas.length - s.historias} ${s.filas.length - s.historias === 1 ? "publicación" : "publicaciones"}`}
                      {s.filas.length - s.historias > 0 && s.historias > 0 && " · "}
                      {s.historias > 0 && `${s.historias} ${s.historias === 1 ? "historia" : "historias"}`}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {s.filas.map(({ idea, historia }) =>
                      historia ? (
                        <FilaHistoria
                          rubro={estudio.rubro}
                          key={historia.id}
                          historia={historia}
                          bloqueada={ocupada}
                          onTipo={(tipo) => ajustarHistoria(historia.id, tipo)}
                          onQuitar={() => ajustarHistoria(historia.id, "quitada")}
                        />
                      ) : (
                        idea && (
                        <FilaIdea
                          key={idea.id}
                          idea={idea}
                          areas={estudio.areas}
                          dias={diasDisponibles}
                          abierta={editando === idea.id}
                          resaltada={cambiadas.has(idea.id)}
                          pensando={pensando === idea.id}
                          bloqueada={ocupada}
                          conIA={ia === true}
                          onAbrir={() => setEditando(editando === idea.id ? null : idea.id)}
                          onGuardar={(cambio) => {
                            aplicar(
                              ideas.map((i) => (i.id === idea.id ? cambio : i)),
                              { resaltar: false },
                            );
                            setEditando(null);
                          }}
                          onOtra={() =>
                            void pedir(
                              `Cambiá la idea del ${fechaCorta(idea.fecha)} ("${idea.tema}") por otra distinta. Dejá las demás como están.`,
                              idea.id,
                            )
                          }
                          onQuitar={() => aplicar(ideas.filter((i) => i.id !== idea.id), { resaltar: false })}
                        />
                        )
                      ),
                    )}
                  </ul>
                </li>
              ))}
            </ol>
          )}
          {quitadas > 0 && !ocupada && (
            <p className="mt-4 text-center text-xs text-suave">
              Quitaste {quitadas} {quitadas === 1 ? "historia" : "historias"}.{" "}
              <button
                type="button"
                className="underline underline-offset-2 hover:text-tinta"
                onClick={() => {
                  const sin = Object.fromEntries(Object.entries(ajustes).filter(([, v]) => v !== "quitada"));
                  setAnteriores((h) => [...h.slice(-19), { ideas, ajustes }]);
                  setAjustes(sin);
                  onCambio(ideas, sin);
                }}
              >
                Volver a sumarlas
              </button>
            </p>
          )}
        </div>

        {ia === false && (
          <p className="border-t border-linea bg-fondo/60 px-4 py-3 text-sm text-suave sm:px-7">
            {usted ? "Toque una idea para cambiar el tema, el enfoque, el día o el formato." : "Tocá una idea para cambiar el tema, el enfoque, el día o el formato."}
          </p>
        )}
        {ia !== false && (
          <section aria-label="Pedile cambios al asistente" className="border-t border-linea bg-fondo/60 px-4 pt-3 sm:px-7">
            {charla.length > 0 && (
              <div className="mb-2.5 max-h-36 space-y-2 overflow-y-auto" aria-live="polite">
                {charla.slice(-4).map((m, i) => (
                  <p
                    key={charla.length - 4 + i}
                    className={`w-fit max-w-[92%] rounded-2xl px-3.5 py-2 text-sm leading-snug ${
                      m.rol === "usuario"
                        ? "ml-auto rounded-br-md bg-tinta text-fondo"
                        : m.error
                          ? "rounded-bl-md bg-red-50 text-red-800 dark:bg-red-400/10 dark:text-red-200"
                          : "rounded-bl-md bg-realce"
                    }`}
                  >
                    {m.texto}
                  </p>
                ))}
                {ocupada && (
                  <p className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-realce px-3.5 py-2 text-sm text-suave">
                    <span className="flex gap-1">
                      {[0, 1, 2].map((n) => (
                        <span
                          key={n}
                          className="size-1.5 rounded-full bg-suave animate-[latir_1s_ease-in-out_infinite]"
                          style={{ animationDelay: `${n * 0.15}s` }}
                        />
                      ))}
                    </span>
                    {pensando === "todo" ? (charla.length === 0 ? "Armando tu propuesta" : "Ajustando la propuesta") : "Buscando otra idea"}
                    {avance ? ` · ${porcentajeDe(avance.tokens, 120 + 170 * ideas.length, avance.segundos)} % · ${avance.segundos} s` : ""}
                  </p>
                )}
                <div ref={finCharla} />
              </div>
            )}
            {!ocupada && reservas.length > 0 && (
              <div className="mb-2.5">
                <button
                  type="button"
                  aria-expanded={verReservas}
                  onClick={() => setVerReservas((v) => !v)}
                  className="min-h-11 rounded-full border border-dashed border-linea bg-panel px-3 py-1.5 text-sm font-medium hover:bg-realce md:min-h-0"
                >
                  {verReservas ? "Ocultar ideas" : `Más ideas (${reservas.length})`}
                </button>
                {verReservas && (
                  <ul className="mt-2 flex flex-col gap-2">
                    {reservas.map((r, n) => (
                      <li key={r.tema} className="rounded-xl border border-linea bg-panel p-3 text-sm">
                        <p className="font-medium">{r.tema}</p>
                        <p className="mt-0.5 text-xs text-suave">{r.enfoque}</p>
                        {cambiando === n ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="w-full text-xs text-suave">¿En lugar de cuál?</span>
                            {ideas.map((i) => (
                              <button
                                key={i.id}
                                type="button"
                                onClick={() => {
                                  aplicar(ideas.map((x) => (x.id === i.id ? { ...x, tema: r.tema, enfoque: r.enfoque, area: r.area } : x)), { resaltar: true, deshacible: true });
                                  setReservas((rs) => rs.filter((_, k) => k !== n));
                                  setCambiando(null);
                                }}
                                className="min-h-11 rounded-full border border-linea bg-fondo px-3 py-1.5 text-left text-xs hover:bg-realce md:min-h-0"
                              >
                                {i.tema}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button type="button" onClick={() => setCambiando(n)} className="toque mt-2 text-sm font-medium underline underline-offset-4">
                            Usar en lugar de otra idea
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {!ocupada && sugerencias.length > 0 && ultimo?.rol === "asistente" && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {sugerencias.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void pedir(s)}
                    className="min-h-11 shrink-0 rounded-full md:min-h-0 border border-linea bg-panel px-3 py-1.5 text-sm hover:bg-realce"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <form
              className="flex items-end gap-2 pb-3"
              onSubmit={(e) => {
                e.preventDefault();
                void pedir(texto);
              }}
            >
              <textarea
                rows={1}
                value={texto}
                maxLength={MAX_INSTRUCCION}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void pedir(texto);
                  }
                }}
                disabled={ia === null}
                placeholder={usted ? "Pídale un cambio: «cambie el del 14 por la promo de primavera»" : "Pedí un cambio: «cambiá el del 14 por la promo de primavera»"}
                aria-label="Pedido de cambios para la propuesta"
                className={`${CAMPO} max-h-28 min-h-11 resize-none`}
              />
              <Boton type="submit" variante="primario" disabled={!texto.trim() || ocupada} aria-label="Enviar pedido" className="px-3.5">
                <Icono nombre="enviar" className="size-4" />
              </Boton>
            </form>
          </section>
        )}

    </VentanaDelMes>
  );
}

function FilaHistoria({
  historia,
  rubro,
  bloqueada,
  onTipo,
  onQuitar,
}: {
  historia: HistoriaPlan;
  rubro?: string;
  bloqueada: boolean;
  onTipo(tipo: TipoHistoria): void;
  onQuitar(): void;
}) {
  const tipos = (Object.keys(TIPOS_HISTORIA) as TipoHistoria[]).filter((t) => t !== "aviso" || historia.puedeAvisar);
  return (
    <li className="ml-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-dashed border-linea bg-fondo/50 py-2 pl-3 pr-1.5 sm:ml-8 sm:flex-nowrap">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-realce text-center leading-none">
        <span className="text-[13px] font-bold tabular-nums">{Number(historia.fecha.slice(8))}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-xs font-medium text-suave">
          <Icono nombre="historia" className="size-3.5" />
          Historia
        </span>
        <span className="line-clamp-2 break-words text-sm leading-snug sm:block sm:truncate">{describirHistoria(historia, rubro)}</span>
      </span>
      <Selector
        chico
        valor={historia.tipo}
        disabled={bloqueada}
        onCambio={onTipo}
        ariaLabel={`Tipo de historia del ${fechaCorta(historia.fecha)}`}
        opciones={tipos.map((t) => ({ valor: t, etiqueta: TIPOS_HISTORIA[t] }))}
        className="order-last mb-1 min-h-11 w-full min-w-0 sm:order-none sm:mb-0 sm:w-auto sm:max-w-36 sm:shrink-0 md:min-h-0"
      />
      <button
        type="button"
        onClick={onQuitar}
        disabled={bloqueada}
        aria-label={`Quitar la historia del ${fechaCorta(historia.fecha)}`}
        title="Quitar"
        className="grid size-11 md:size-9 shrink-0 place-items-center rounded-lg text-suave hover:bg-realce hover:text-red-600 disabled:opacity-40"
      >
        <Icono nombre="cerrar" className="size-4" />
      </button>
    </li>
  );
}

function Esqueleto({ filas }: { filas: number }) {
  return (
    <div className="space-y-2" aria-label="Armando la propuesta">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-2xl border border-linea p-3" style={{ animationDelay: `${i * 80}ms` }}>
          <div className="size-12 shrink-0 rounded-xl bg-realce" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 rounded bg-realce" />
            <div className="h-3 w-5/6 rounded bg-realce" />
          </div>
        </div>
      ))}
    </div>
  );
}

function FilaIdea({
  idea,
  areas,
  dias,
  abierta,
  resaltada,
  pensando,
  bloqueada,
  conIA,
  onAbrir,
  onGuardar,
  onOtra,
  onQuitar,
}: {
  idea: Idea;
  areas: string[];
  dias: string[];
  abierta: boolean;
  resaltada: boolean;
  pensando: boolean;
  bloqueada: boolean;
  conIA: boolean;
  onAbrir(): void;
  onGuardar(idea: Idea): void;
  onOtra(): void;
  onQuitar(): void;
}) {
  const dia = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" })
    .format(new Date(idea.fecha + "T00:00:00Z"))
    .replace(".", "");

  return (
    <li
      className={`rounded-2xl border bg-panel transition ${
        resaltada ? "border-coral ring-2 ring-coral/30" : "border-linea"
      } ${pensando ? "animate-pulse" : ""}`}
    >
      <div className="flex items-start gap-3 p-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-realce text-center leading-none">
          <span>
            <span className="block text-xs font-semibold uppercase text-suave">{dia}</span>
            <span className="mt-0.5 block text-lg font-bold tabular-nums">{Number(idea.fecha.slice(8))}</span>
          </span>
        </div>
        <button type="button" onClick={onAbrir} disabled={bloqueada} className="min-w-0 flex-1 text-left" aria-expanded={abierta}>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-suave">
            <span className="inline-flex items-center gap-1 font-medium">
              <Icono nombre={idea.formato} className="size-3.5" />
              {FORMATOS[idea.formato]}
            </span>
            {idea.area && <span className="truncate">· {idea.area}</span>}
          </span>
          <span className="mt-0.5 block font-semibold leading-snug">{idea.tema}</span>
          {idea.enfoque && <span className="mt-0.5 block text-sm leading-snug text-suave">{idea.enfoque}</span>}
        </button>
        <div className="flex shrink-0 items-center">
          {conIA && (
            <button
              type="button"
              onClick={onOtra}
              disabled={bloqueada}
              aria-label={`Otra idea para el ${fechaCorta(idea.fecha)}`}
              title="Otra idea"
              className="grid size-11 md:size-9 place-items-center rounded-lg text-suave hover:bg-realce hover:text-tinta disabled:opacity-40"
            >
              <Icono nombre="rehacer" className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onAbrir}
            disabled={bloqueada}
            aria-label={`Editar la idea del ${fechaCorta(idea.fecha)}`}
            title="Editar"
            className="grid size-11 md:size-9 place-items-center rounded-lg text-suave hover:bg-realce hover:text-tinta disabled:opacity-40"
          >
            <Icono nombre="editar" className="size-4" />
          </button>
          <button
            type="button"
            onClick={onQuitar}
            disabled={bloqueada}
            aria-label={`Quitar la idea del ${fechaCorta(idea.fecha)}`}
            title="Quitar"
            className="grid size-11 md:size-9 place-items-center rounded-lg text-suave hover:bg-realce hover:text-red-600 disabled:opacity-40"
          >
            <Icono nombre="cerrar" className="size-4" />
          </button>
        </div>
      </div>

      {abierta && <EditorIdea idea={idea} areas={areas} dias={dias} onGuardar={onGuardar} onCancelar={onAbrir} />}
    </li>
  );
}

// Se monta al abrir el editor, así parte siempre de la versión actual de la idea.
function EditorIdea({
  idea,
  areas,
  dias,
  onGuardar,
  onCancelar,
}: {
  idea: Idea;
  areas: string[];
  dias: string[];
  onGuardar(idea: Idea): void;
  onCancelar(): void;
}) {
  const [borrador, setBorrador] = useState(idea);
  return (
    <form
      className="grid gap-3 border-t border-linea p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (borrador.tema.trim().length < 3) return;
        onGuardar({ ...borrador, tema: borrador.tema.trim(), enfoque: borrador.enfoque.trim() });
      }}
    >
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-xs text-suave">Tema</span>
        <input
          value={borrador.tema}
          maxLength={MAX_TEMA}
          autoFocus
          onChange={(e) => setBorrador({ ...borrador, tema: e.target.value })}
          className={CAMPO}
        />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-xs text-suave">Enfoque (qué va a contar la pieza)</span>
        <textarea
          value={borrador.enfoque}
          maxLength={MAX_ENFOQUE}
          rows={2}
          placeholder="Ej.: los tres errores más comunes y cómo evitarlos"
          onChange={(e) => setBorrador({ ...borrador, enfoque: e.target.value })}
          className={`${CAMPO} resize-y`}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-suave">Día</span>
        <Selector
          valor={borrador.fecha}
          onCambio={(fecha) => setBorrador({ ...borrador, fecha })}
          ariaLabel="Día"
          opciones={dias.map((d) => ({ valor: d, etiqueta: fechaCorta(d) }))}
        />
      </label>
      {idea.formato === "reel" ? (
        areas.length > 0 && <SelectorArea areas={areas} valor={borrador.area} onCambio={(area) => setBorrador({ ...borrador, area })} />
      ) : (
        <fieldset>
          <legend className="mb-1 block text-xs text-suave">Formato</legend>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-linea p-1">
            {(["post", "carrusel"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={borrador.formato === f}
                onClick={() => setBorrador({ ...borrador, formato: f })}
                className={`inline-flex min-h-11 md:min-h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition ${
                  borrador.formato === f ? "bg-tinta text-fondo" : "text-suave hover:bg-realce hover:text-tinta"
                }`}
              >
                <Icono nombre={f} className="size-4" />
                {FORMATOS[f]}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {idea.formato !== "reel" && areas.length > 0 && (
        <SelectorArea areas={areas} valor={borrador.area} onCambio={(area) => setBorrador({ ...borrador, area })} />
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Boton type="button" variante="sutil" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" variante="primario" disabled={borrador.tema.trim().length < 3}>
          Guardar
        </Boton>
      </div>
    </form>
  );
}

function SelectorArea({ areas, valor, onCambio }: { areas: string[]; valor: string; onCambio(area: string): void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-suave">Área o servicio</span>
      <Selector
        valor={valor}
        onCambio={onCambio}
        ariaLabel="Área o servicio"
        opciones={[...(!areas.includes(valor) && valor ? [valor] : []), ...areas].map((a) => ({ valor: a, etiqueta: a }))}
      />
    </label>
  );
}
