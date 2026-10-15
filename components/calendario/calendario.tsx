"use client";

import { useMemo, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, COLOR_ESTADO, Encabezado, EtiquetaEstado, EtiquetaFormato, Icono, Tarjeta } from "@/components/ui";
import { revisar } from "@/lib/cumplimiento";
import { DIAS_SEMANA, fechaCorta, fechaLarga, hoyISO, nombreMes, semanasDelMes } from "@/lib/fechas";
import { guardarContexto, hayContexto, leerContexto, type ContextoMes } from "@/lib/contexto-mes";
import { pedirContenido } from "@/lib/ia/cliente";
import { memoriaDe } from "@/lib/memoria";
import { horarioSugerido } from "@/lib/piezas";
import { cupoDe, historiaNueva, huecosDelMes, usoDelPlan } from "@/lib/planificador";
import { guardarPropuesta, ideasVigentes, leerPropuesta, propuestaBase, type Idea, type Propuesta } from "@/lib/propuesta";
import { nuevoId } from "@/lib/texto";
import { esPublicacion, ESTADOS, FORMATOS, PLANES, porRevisar, type Formato, type Pieza } from "@/lib/tipos";
import { ContanosDelMes } from "./contanos-del-mes";
import { PanelPieza } from "./panel-pieza";
import { PropuestaDelMes } from "./propuesta-del-mes";
import { PrimerosPasos } from "./primeros-pasos";

function mesInicial(piezas: Pieza[]) {
  const hoy = hoyISO().slice(0, 7);
  // Si este mes no tiene nada planificado, se abre el último mes con piezas.
  const elegido = piezas.some((p) => p.fecha.startsWith(hoy)) ? hoy : (piezas.at(-1)?.fecha.slice(0, 7) ?? hoy);
  const [anio, mes] = elegido.split("-").map(Number);
  return { anio, mes: mes - 1 };
}

function Ficha({
  pieza,
  rubro,
  onAbrir,
  arrastrable,
}: {
  pieza: Pieza;
  rubro: string;
  onAbrir(): void;
  arrastrable?: boolean;
}) {
  const conAlerta = porRevisar(pieza) && revisar(pieza.contenido, rubro).length > 0;
  return (
    <button
      type="button"
      draggable={arrastrable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", pieza.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onAbrir}
      title={`${FORMATOS[pieza.formato]} · ${pieza.tema} · ${ESTADOS[pieza.estado]}`}
      className={`flex w-full items-start gap-1.5 rounded-lg bg-realce px-2 py-1.5 text-left text-xs transition hover:ring-2 hover:ring-tinta/15 ${
        pieza.estado === "descartada" ? "opacity-55" : ""
      }`}
    >
      <span className={`mt-1 size-2 shrink-0 rounded-full ${COLOR_ESTADO[pieza.estado].punto}`} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-[11px] text-suave">
          <Icono nombre={pieza.formato} className="size-3.5" />
          {pieza.hora}
          {conAlerta && <Icono nombre="alerta" className="ml-auto size-3.5 text-red-600" />}
        </span>
        <span className={`line-clamp-2 font-medium leading-snug ${pieza.estado === "descartada" ? "line-through" : ""}`}>
          {pieza.tema}
        </span>
      </span>
    </button>
  );
}

export function Calendario() {
  const { listo, estudio } = useEstudio();
  return listo && estudio ? <Mes key={estudio.id} /> : null;
}

function Mes() {
  const { estudio, piezas, historial, guardarPieza } = useEstudio();
  const [{ anio, mes }, setMes] = useState(() => mesInicial(piezas));
  const [formato, setFormato] = useState<Formato | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [destino, setDestino] = useState<string | null>(null);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [avisoPlan, setAvisoPlan] = useState<string | null>(null);
  const [contando, setContando] = useState(false);
  // Propuesta del mes abierta. "nueva": recién salida de "Contanos del mes", falta pedírsela a la IA.
  const [propuesta, setPropuesta] = useState<(Propuesta & { nueva: boolean }) | null>(null);
  const [contexto, setContexto] = useState<ContextoMes>(() => leerContexto(estudio?.id ?? "", `${anio}-${String(mes + 1).padStart(2, "0")}`));

  const prefijo = `${anio}-${String(mes + 1).padStart(2, "0")}`;
  const delMes = useMemo(() => piezas.filter((p) => p.fecha.startsWith(prefijo)), [piezas, prefijo]);
  const visibles = formato ? delMes.filter((p) => p.formato === formato) : delMes;
  const porDia = useMemo(() => {
    const mapa = new Map<string, Pieza[]>();
    for (const p of visibles) mapa.set(p.fecha, [...(mapa.get(p.fecha) ?? []), p]);
    return mapa;
  }, [visibles]);

  if (!estudio) return null;

  const hoy = hoyISO();
  const seleccionada = piezas.find((p) => p.id === abierta) ?? null;
  const lista = dia ? visibles.filter((p) => p.fecha === dia) : visibles;

  function mover(delta: number) {
    const fecha = new Date(Date.UTC(anio, mes + delta, 1));
    setMes({ anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() });
    setDia(null);
  }

  const plan = cupoDe(estudio);
  const uso = usoDelPlan(estudio, piezas);
  const huecos = huecosDelMes(estudio, piezas, anio, mes);
  // Una propuesta que quedó a medio revisar se retoma con el mismo botón.
  const enRevision = !propuesta && !progreso && huecos.length > 0 && ideasVigentes(leerPropuesta(estudio.id, prefijo)?.ideas ?? [], hoy).length > 0;

  // "Completar el mes" tiene dos pasos: unas preguntas cortas para que el contenido sea más personal
  // y la propuesta del mes, que se revisa y ajusta antes de que se arme ninguna pieza.
  // Si ya había una propuesta a medio revisar para este mes, se retoma desde ahí.
  function abrirContanos() {
    const guardada = leerPropuesta(estudio!.id, prefijo);
    const vigentes = guardada ? ideasVigentes(guardada.ideas, hoy) : [];
    if (guardada && vigentes.length > 0) {
      setContexto(leerContexto(estudio!.id, prefijo));
      setPropuesta({ ...guardada, ideas: vigentes, nueva: false });
      return;
    }
    setContexto(leerContexto(estudio!.id, prefijo));
    setContando(true);
  }

  function proponer(ctx: ContextoMes, usarFotos: boolean) {
    const ideas = propuestaBase(estudio!, piezas, huecos, hayContexto(ctx) ? ctx : undefined);
    if (ideas.length === 0) {
      // Solo historias pendientes (o sin temas): no hay nada que proponer, se arma directo.
      if (huecos.some((h) => h.formato !== "historia")) {
        setAvisoPlan("Cargá temas en el perfil de la marca para poder planificar el mes.");
        return;
      }
      void completarMes([], ctx, usarFotos);
      return;
    }
    const nueva: Propuesta = { mes: prefijo, ideas, usarFotos };
    guardarPropuesta(estudio!.id, nueva, prefijo);
    setAvisoPlan(null);
    setPropuesta({ ...nueva, nueva: true });
  }

  // Arma las piezas de la propuesta aprobada: primero las publicaciones y el reel, con el enfoque
  // acordado; después las historias, que acompañan a la publicación más cercana.
  async function completarMes(ideas: Idea[], ctx: ContextoMes, usarFotos: boolean) {
    const actual = estudio!;
    const locales = [...piezas];
    const contextoMes = hayContexto(ctx) ? ctx : undefined;
    // Las fotos propias (plan Imparable) se reparten entre las piezas, seguidas desde la última usada.
    const fotos = usarFotos && PLANES[actual.plan].fotosPropias ? (actual.fotos ?? []) : [];
    let siguienteFoto = locales.filter((p) => p.contenido.imagen).length;
    const conFoto = (c: Pieza["contenido"]): Pieza["contenido"] =>
      fotos.length > 0 ? { ...c, imagen: fotos[siguienteFoto++ % fotos.length].src } : c;
    setAvisoPlan(null);
    const historias = huecos.filter((h) => h.formato === "historia");
    const total = ideas.length + historias.length;
    let hechas = 0;
    const base = (fecha: string, formato: Formato) => ({
      id: nuevoId("p"),
      estudioId: actual.id,
      formato,
      fecha,
      hora: horarioSugerido(formato, fecha).hora,
      estado: "pendiente" as const,
      version: 1,
      actualizada: new Date().toISOString(),
    });
    try {
      for (const idea of ideas) {
        setProgreso(`Armando ${++hechas} de ${total}…`);
        const r = await pedirContenido(actual, {
          tema: idea.tema,
          formato: idea.formato,
          area: idea.area,
          enfoque: idea.enfoque || undefined,
          memoria: memoriaDe(locales),
          contextoMes,
        });
        const nueva: Pieza = { ...base(idea.fecha, idea.formato), area: idea.area, tema: idea.tema, contenido: conFoto(r.contenido) };
        guardarPieza(nueva, "planificada");
        locales.push(nueva);
      }
      for (const hueco of historias) {
        setProgreso(`Armando ${++hechas} de ${total}…`);
        const distancia = (p: Pieza) => Math.abs(Date.parse(p.fecha) - Date.parse(hueco.fecha));
        // Las historias acompañan a publicaciones que pasan el chequeo de cumplimiento.
        const cercanas = locales
          .filter((p) => p.estado !== "descartada" && esPublicacion(p.formato) && revisar(p.contenido, actual.rubro).length === 0)
          .sort((a, b) => distancia(a) - distancia(b));
        const historia = historiaNueva(actual, cercanas, locales, hueco.fecha);
        if (!historia) continue;
        const nueva: Pieza = { ...base(hueco.fecha, "historia"), area: historia.area, tema: historia.tema, contenido: conFoto(historia.contenido) };
        guardarPieza(nueva, "planificada");
        locales.push(nueva);
      }
      setAvisoPlan(`Listo: se sumaron ${hechas} piezas al mes. Quedan pendientes de tu aprobación.`);
    } catch {
      setAvisoPlan("Uy, no se pudo terminar. Probá de nuevo: lo que ya estaba armado quedó guardado.");
    } finally {
      setProgreso(null);
    }
  }

  function soltar(id: string, fecha: string) {
    const pieza = piezas.find((p) => p.id === id);
    if (!pieza || pieza.fecha === fecha) return;
    guardarPieza({ ...pieza, fecha }, "reprogramada", `Del ${fechaCorta(pieza.fecha)} al ${fechaCorta(fecha)}`);
  }

  return (
    <>
      <Encabezado
        titulo="Calendario"
        descripcion="La planificación del mes según tu plan. Tocá una pieza para verla, cambiarla o reprogramarla."
      >
        <div className="flex items-center gap-1 rounded-xl border border-linea bg-panel p-1">
          <button
            type="button"
            onClick={() => mover(-1)}
            aria-label="Mes anterior"
            className="grid size-9 place-items-center rounded-lg text-suave hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="izquierda" className="size-4" />
          </button>
          <span className="min-w-36 text-center text-sm font-semibold">{nombreMes(anio, mes)}</span>
          <button
            type="button"
            onClick={() => mover(1)}
            aria-label="Mes siguiente"
            className="grid size-9 place-items-center rounded-lg text-suave hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="derecha" className="size-4" />
          </button>
        </div>
      </Encabezado>

      <PrimerosPasos
        estudio={estudio}
        piezas={piezas}
        historial={historial}
        armando={!!progreso}
        onArmarMes={abrirContanos}
      />

      <Tarjeta className="mb-4 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Plan {estudio.marcasContratadas ? "Community Manager" : plan.nombre}</p>
            <p className="text-xs text-suave">
              {estudio.marcasContratadas
                ? `${plan.publicaciones} publicaciones y ${plan.historias} historias por semana${plan.reels ? ", más 1 reel al mes" : ""}`
                : plan.resumen}
            </p>
          </div>
          <Boton variante={huecos.length > 0 ? "primario" : "secundario"} disabled={huecos.length === 0 || !!progreso} onClick={abrirContanos}>
            <Icono nombre="generar" className="size-4" />
            {progreso ?? (enRevision ? "Seguir con la propuesta del mes" : huecos.length > 0 ? `Completar el mes (${huecos.length} ${huecos.length === 1 ? "pieza" : "piezas"})` : "Mes completo")}
          </Boton>
        </div>
        <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
          {[
            { nombre: "Publicaciones esta semana", ...uso.publicaciones },
            { nombre: "Historias esta semana", ...uso.historias },
            { nombre: "Reel del mes", ...uso.reels },
          ]
            .filter((m) => m.cupo > 0)
            .map((m) => (
              <div key={m.nombre}>
                <p className="flex justify-between text-xs">
                  <span className="text-suave">{m.nombre}</span>
                  <span className="font-medium tabular-nums">
                    {Math.min(m.hechas, m.cupo)} de {m.cupo}
                  </span>
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-realce">
                  <div
                    className={`h-full rounded-full ${m.hechas >= m.cupo ? "bg-emerald-500" : "bg-amber-500"}`}
                    style={{ width: `${Math.min(100, (m.hechas / m.cupo) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
        </div>
        {avisoPlan && (
          <p aria-live="polite" className="mt-3 text-sm text-suave">
            {avisoPlan}
          </p>
        )}
      </Tarjeta>

      <dl className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {[
          { nombre: "Por revisar", punto: COLOR_ESTADO.pendiente.punto, cantidad: delMes.filter(porRevisar).length },
          { nombre: "Aprobadas", punto: COLOR_ESTADO.aprobada.punto, cantidad: delMes.filter((p) => p.estado === "aprobada").length },
          { nombre: "Publicadas", punto: COLOR_ESTADO.publicada.punto, cantidad: delMes.filter((p) => p.estado === "publicada").length },
          { nombre: "Descartadas", punto: COLOR_ESTADO.descartada.punto, cantidad: delMes.filter((p) => p.estado === "descartada").length },
        ].map((r) => (
          <div key={r.nombre} className="rounded-2xl border border-linea bg-panel px-2.5 py-3 sm:px-4 sm:py-3.5">
            <dt className="flex items-center gap-1.5 truncate text-[11px] text-suave sm:gap-2 sm:text-xs">
              <span className={`size-2 shrink-0 rounded-full ${r.punto}`} />
              {r.nombre}
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{r.cantidad}</dd>
          </div>
        ))}
      </dl>

      <div className="sin-barra mb-4 flex gap-2 overflow-x-auto">
        {([null, ...(Object.keys(FORMATOS) as Formato[])] as (Formato | null)[]).map((f) => {
          const activo = formato === f;
          return (
            <button
              key={f ?? "todos"}
              type="button"
              aria-pressed={activo}
              onClick={() => setFormato(f)}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
                activo ? "border-tinta bg-tinta text-fondo" : "border-linea bg-panel text-suave hover:text-tinta"
              }`}
            >
              {f && <Icono nombre={f} className="size-4" />}
              {f ? FORMATOS[f] : "Todos"}
            </button>
          );
        })}
      </div>

      <Tarjeta className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-linea text-center text-xs font-medium text-suave">
          {DIAS_SEMANA.map((d) => (
            <div key={d} className="py-2.5">
              {d}
            </div>
          ))}
        </div>
        {semanasDelMes(anio, mes).map((semana, i) => (
          <div key={i} className="grid grid-cols-7 border-b border-linea last:border-b-0">
            {semana.map((fecha, j) => {
              if (!fecha) return <div key={j} className="border-r border-linea bg-fondo/50 last:border-r-0" />;
              const delDia = porDia.get(fecha) ?? [];
              const esHoy = fecha === hoy;
              return (
                <div
                  key={j}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDestino(fecha);
                  }}
                  onDragLeave={() => setDestino((d) => (d === fecha ? null : d))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDestino(null);
                    soltar(e.dataTransfer.getData("text/plain"), fecha);
                  }}
                  onClick={() => setDia((d) => (d === fecha ? null : fecha))}
                  className={`min-h-14 border-r border-linea p-1.5 transition last:border-r-0 md:min-h-32 md:p-2 ${
                    destino === fecha ? "bg-realce" : ""
                  } ${dia === fecha ? "max-md:bg-realce" : ""}`}
                >
                  <span
                    className={`mx-auto grid size-6 place-items-center rounded-full text-xs tabular-nums md:mx-0 ${
                      esHoy ? "bg-tinta font-semibold text-fondo" : "text-suave"
                    }`}
                  >
                    {Number(fecha.slice(8))}
                  </span>
                  <div className="mt-1 flex justify-center gap-1 md:hidden">
                    {delDia.slice(0, 3).map((p) => (
                      <span key={p.id} className={`size-1.5 rounded-full ${COLOR_ESTADO[p.estado].punto}`} />
                    ))}
                  </div>
                  <div className="mt-1.5 hidden flex-col gap-1 md:flex" onClick={(e) => e.stopPropagation()}>
                    {delDia.map((p) => (
                      <Ficha key={p.id} pieza={p} rubro={estudio.rubro} arrastrable={p.estado !== "publicada"} onAbrir={() => setAbierta(p.id)} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </Tarjeta>
      <p className="mt-3 hidden text-xs text-suave md:block">
        Arrastrá una pieza a otro día para reprogramarla.
      </p>

      <section className="mt-6 md:hidden">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold first-letter:uppercase">{dia ? fechaLarga(dia) : "Todo el mes"}</h2>
          {dia && (
            <button type="button" onClick={() => setDia(null)} className="text-sm text-suave underline underline-offset-4">
              Ver todo el mes
            </button>
          )}
        </div>
        {lista.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-linea px-4 py-8 text-center text-sm text-suave">
            No hay publicaciones {dia ? "este día" : "este mes"}.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lista.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setAbierta(p.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-linea bg-panel p-3.5 text-left"
                >
                  <span className="w-11 shrink-0 text-center">
                    <span className="block text-lg font-semibold leading-none tabular-nums">{Number(p.fecha.slice(8))}</span>
                    <span className="mt-1 block text-[11px] text-suave">{p.hora}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.tema}</span>
                    <span className="mt-1 flex items-center gap-3">
                      <EtiquetaFormato formato={p.formato} />
                      <span className="truncate text-xs text-suave">{p.area}</span>
                    </span>
                  </span>
                  <EtiquetaEstado estado={p.estado} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {seleccionada && <PanelPieza key={seleccionada.id} pieza={seleccionada} onCerrar={() => setAbierta(null)} />}

      <ContanosDelMes
        abierta={contando}
        mes={nombreMes(anio, mes)}
        piezas={huecos.length}
        areas={estudio.areas}
        fotos={PLANES[estudio.plan].fotosPropias ? (estudio.fotos ?? []).length : 0}
        inicial={contexto}
        onCerrar={() => setContando(false)}
        onArmar={(ctx, usarFotos) => {
          guardarContexto(estudio.id, prefijo, ctx);
          setContexto(ctx);
          setContando(false);
          proponer(ctx, usarFotos);
        }}
      />

      {propuesta && (
        <PropuestaDelMes
          key={`${propuesta.mes}-${propuesta.nueva}`}
          estudio={estudio}
          anio={anio}
          mes={mes}
          desde={hoy}
          ideas={propuesta.ideas}
          nueva={propuesta.nueva}
          historias={huecos.filter((h) => h.formato === "historia")}
          contexto={hayContexto(contexto) ? contexto : undefined}
          memoria={memoriaDe(piezas)}
          onCambio={(ideas) => guardarPropuesta(estudio.id, { mes: propuesta.mes, ideas, usarFotos: propuesta.usarFotos }, propuesta.mes)}
          onCerrar={() => setPropuesta(null)}
          onVolver={() => {
            setPropuesta(null);
            setContexto(leerContexto(estudio.id, prefijo));
            setContando(true);
          }}
          onAprobar={(ideas) => {
            guardarPropuesta(estudio.id, null, propuesta.mes);
            setPropuesta(null);
            void completarMes(ideas, leerContexto(estudio.id, prefijo), propuesta.usarFotos);
          }}
        />
      )}
    </>
  );
}
