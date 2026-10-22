"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Escalado } from "@/components/piezas/base";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { Miniatura } from "@/components/piezas/miniatura";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { EtiquetaEstado, EtiquetaFormato, Icono, Tarjeta } from "@/components/ui";
import { fechaCorta, hoyISO } from "@/lib/fechas";
import { escenasDe, laminasDe } from "@/lib/piezas";
import { armarResumen, sumarDias, type Resumen } from "@/lib/resumen";
import { FORMATOS, type Estudio, type Formato, type Pieza } from "@/lib/tipos";

// Plan de contenido de una cuenta en una sola página larga: portada con totales, destacadas, grilla del perfil, mezcla de
// temas, semana por semana (con todas las placas y el texto para copiar) y cómo medir. Lo usan el Resumen del panel y la
// página pública que se comparte con un enlace (`publico`: sin controles de la app, con un pie de Posty).

const diaYMes = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

const PLURALES: Record<Formato, string> = { post: "Posts", carrusel: "Carruseles", historia: "Historias", reel: "Reels" };

const METRICAS = [
  { que: "Guardados", donde: "Estadísticas de cada publicación", para: "El contenido útil se guarda: repetí esos temas." },
  { que: "Compartidos", donde: "Estadísticas de cada publicación", para: "Lo que se recomienda llega a gente nueva." },
  { que: "Visitas al perfil y toques en el link", donde: "Panel profesional → Estadísticas", para: "Mide el interés real en tu marca." },
  { que: "Alcance", donde: "Estadísticas de cada publicación", para: "A cuánta gente le llegó cada pieza." },
  { que: "Mensajes y comentarios", donde: "Bandeja de entrada", para: "Respondelos el mismo día: es lo que más acerca." },
];

const textoDe = (p: Pieza) => `${p.contenido.texto}\n\n${p.contenido.hashtags.join(" ")}`.trim();

export function PaginaResumen({ estudio, piezas, publico = false }: { estudio: Estudio; piezas: Pieza[]; publico?: boolean }) {
  const r = useMemo(() => armarResumen(piezas, hoyISO()), [piezas]);
  if (r.total === 0) return null;

  const enlaces = [
    { id: "resumen", texto: "Resumen" },
    ...(r.destacadas.length ? [{ id: "destacadas", texto: "Destacadas" }] : []),
    { id: "grilla", texto: "Grilla" },
    ...r.semanas.map((_, i) => ({ id: `semana-${i + 1}`, texto: `Semana ${i + 1}` })),
    { id: "medir", texto: "Cómo medir" },
  ];

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <nav
        aria-label="Secciones"
        className={`-mx-4 flex gap-2 overflow-x-auto px-4 py-2 sin-barra md:mx-0 md:px-0 ${publico ? "sticky top-0 z-20 bg-fondo/95 backdrop-blur" : ""}`}
      >
        {enlaces.map((e) => (
          <a
            key={e.id}
            href={`#${e.id}`}
            className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-linea bg-panel px-3.5 text-sm font-medium text-suave transition hover:text-tinta"
          >
            {e.texto}
          </a>
        ))}
      </nav>

      <Portada estudio={estudio} r={r} publico={publico} />
      {r.destacadas.length > 0 && <Destacadas estudio={estudio} piezas={r.destacadas} />}
      <Grilla estudio={estudio} piezas={r.grilla} />
      <Temas temas={r.temas} total={r.total} />
      {r.semanas.map((s, i) => (
        <Semana key={s.lunes} numero={i + 1} lunes={s.lunes} piezas={s.piezas} estudio={estudio} publico={publico} />
      ))}
      <ComoMedir />
      {publico && (
        <p className="pb-6 pt-2 text-center text-sm text-suave">
          Plan armado con{" "}
          <a href="https://www.posty.com.ar" className="font-semibold text-tinta underline underline-offset-4">
            Posty
          </a>
          .
        </p>
      )}
    </div>
  );
}

function Portada({ estudio, r, publico }: { estudio: Estudio; r: Resumen; publico: boolean }) {
  const avance = Math.round((r.publicadas / r.total) * 100);
  return (
    <Tarjeta className="scroll-mt-20 p-5 md:p-6">
      <span id="resumen" className="block scroll-mt-20" />
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-coral-profundo">Plan de @{estudio.usuario || estudio.slug}</p>
      <h2 className="mt-2 font-titulo text-xl font-bold tracking-tight md:text-2xl">
        Del {diaYMes(r.desde!)} al {diaYMes(r.hasta!)}
      </h2>
      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(r.porFormato) as Formato[])
          .filter((f) => r.porFormato[f] > 0)
          .map((f) => (
            <div key={f} className="rounded-xl bg-realce px-3.5 py-3">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-suave">
                <Icono nombre={f} className="size-4" />
                {PLURALES[f]}
              </dt>
              <dd className="mt-1 font-titulo text-2xl font-bold">{r.porFormato[f]}</dd>
            </div>
          ))}
      </dl>
      <div className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">Publicadas</span>
          <span className="text-suave">
            {r.publicadas} de {r.total}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-realce">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${avance}%` }} />
        </div>
      </div>
      {r.proxima &&
        (publico ? (
          <ProximaPieza estudio={estudio} pieza={r.proxima} />
        ) : (
          <Link href={`/${estudio.slug}/entrega`} className="block transition hover:opacity-90">
            <ProximaPieza estudio={estudio} pieza={r.proxima} />
          </Link>
        ))}
    </Tarjeta>
  );
}

function ProximaPieza({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  return (
    <div className="mt-5 flex items-center gap-3 rounded-xl border border-linea p-3">
      <span className="flex aspect-[9/16] w-10 shrink-0 items-center justify-center">
        <Miniatura estudio={estudio} pieza={pieza} className="rounded-md" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-suave">Lo próximo</span>
        <span className="block truncate text-sm font-medium">{pieza.tema}</span>
        <span className="block text-xs text-suave">
          {FORMATOS[pieza.formato]} · {fechaCorta(pieza.fecha)}, {pieza.hora} h
        </span>
      </span>
    </div>
  );
}

// Una placa de la pieza, a su tamaño de vista previa. Cada pieza trae sus placas en orden.
function Placa({ estudio, pieza, indice }: { estudio: Estudio; pieza: Pieza; indice: number }) {
  if (pieza.formato === "historia" || pieza.formato === "reel") {
    return (
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto} className="rounded-lg border border-linea">
        <EscenaVertical estudio={estudio} pieza={pieza} escena={escenasDe(pieza)[indice]} />
      </Escalado>
    );
  }
  return (
    <Escalado ancho={POST.ancho} alto={POST.alto} className="rounded-lg border border-linea">
      {pieza.formato === "carrusel" ? <LaminaCarrusel estudio={estudio} pieza={pieza} indice={indice} /> : <PlantillaPost estudio={estudio} pieza={pieza} />}
    </Escalado>
  );
}

function TiraDePlacas({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  const cantidad = vertical ? escenasDe(pieza).length : pieza.formato === "carrusel" ? laminasDe(pieza) : 1;
  return (
    <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 sin-barra" aria-label={`Placas de ${pieza.tema}`}>
      {Array.from({ length: cantidad }, (_, i) => (
        <li key={i} className={`shrink-0 snap-start ${vertical ? "w-24 sm:w-28" : "w-32 sm:w-40"}`}>
          <Placa estudio={estudio} pieza={pieza} indice={i} />
        </li>
      ))}
    </ul>
  );
}

function Destacadas({ estudio, piezas }: { estudio: Estudio; piezas: Pieza[] }) {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 id="destacadas" className="scroll-mt-20 font-titulo text-lg font-bold tracking-tight">
        Destacadas
      </h2>
      <p className="mt-1 text-sm text-suave">Quedan fijas en el perfil, debajo de la descripción.</p>
      <ul className="mt-4 flex flex-col gap-5">
        {piezas.map((p) => (
          <li key={p.id}>
            <div className="flex items-center gap-3">
              <span className="block size-12 shrink-0 overflow-hidden rounded-full border border-linea">
                <span className="block -mt-[20%]">
                  <Miniatura estudio={estudio} pieza={p} />
                </span>
              </span>
              <div>
                <p className="text-sm font-semibold">{p.tema}</p>
                <p className="text-xs text-suave">{escenasDe(p).length} historias</p>
              </div>
            </div>
            <div className="mt-3">
              <TiraDePlacas estudio={estudio} pieza={p} />
            </div>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

function Grilla({ estudio, piezas }: { estudio: Estudio; piezas: Pieza[] }) {
  const hoy = hoyISO();
  if (piezas.length === 0) return null;
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 id="grilla" className="scroll-mt-20 font-titulo text-lg font-bold tracking-tight">
        Así se va a ver el perfil
      </h2>
      <p className="mt-1 text-sm text-suave">Las publicaciones del feed, de la más nueva a la más vieja, como en Instagram.</p>
      <ul className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-1">
        {piezas.map((p) => (
          <li key={p.id} className="relative flex aspect-[4/5] items-center overflow-hidden bg-realce">
            <span className="w-full">
              <Miniatura estudio={estudio} pieza={p} />
            </span>
            {p.estado !== "publicada" && (
              <span className={`absolute left-1 top-1 rounded-full px-1.5 py-0.5 text-xs font-semibold ${p.fecha < hoy ? "bg-amber-100 text-amber-900" : "bg-panel/90 text-tinta"}`}>
                {fechaCorta(p.fecha).replace(/^\S+\s/, "")}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

function Temas({ temas, total }: { temas: { area: string; cantidad: number }[]; total: number }) {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="font-titulo text-lg font-bold tracking-tight">Mezcla de temas</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {temas.map((t) => (
          <li key={t.area}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium">{t.area}</span>
              <span className="text-suave">{t.cantidad}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-realce">
              <div className="h-full rounded-full bg-coral" style={{ width: `${Math.round((t.cantidad / total) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

function Semana({ numero, lunes, piezas, estudio, publico }: { numero: number; lunes: string; piezas: Pieza[]; estudio: Estudio; publico: boolean }) {
  return (
    <section aria-labelledby={`semana-${numero}`}>
      <h2 id={`semana-${numero}`} className="scroll-mt-20 font-titulo text-lg font-bold tracking-tight">
        Semana {numero}
      </h2>
      <p className="mt-0.5 text-sm text-suave">
        Del {diaYMes(lunes)} al {diaYMes(sumarDias(lunes, 6))}
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {piezas.map((p) => (
          <li key={p.id}>
            <Tarjeta className="p-4 md:p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-xs font-semibold text-suave">
                  {fechaCorta(p.fecha)} · {p.hora} h
                </span>
                <EtiquetaFormato formato={p.formato} />
                <span className="ml-auto">
                  {publico ? (
                    <span className="text-xs font-medium text-suave">{p.estado === "publicada" ? "Publicada" : "Próximamente"}</span>
                  ) : (
                    <EtiquetaEstado estado={p.estado} />
                  )}
                </span>
              </div>
              <h3 className="mt-2 text-[15px] font-semibold leading-snug">{p.tema}</h3>
              <p className="text-xs text-suave">{p.area}</p>
              <div className="mt-3">
                <TiraDePlacas estudio={estudio} pieza={p} />
              </div>
              {textoDe(p) && (
                <div className="mt-2 rounded-xl bg-realce p-3.5">
                  <p className="whitespace-pre-line text-sm leading-relaxed">{textoDe(p)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <BotonCopiar texto={textoDe(p)} />
                    {!publico && (
                      <Link href={`/${estudio.slug}/entrega`} className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave underline underline-offset-4 hover:text-tinta">
                        Descargar en Entrega
                      </Link>
                    )}
                  </div>
                </div>
              )}
              {p.comentario && !publico && <p className="mt-2 text-sm text-suave">Nota: {p.comentario}</p>}
            </Tarjeta>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const t = document.createElement("textarea");
      t.value = texto;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  }
  return (
    <button
      type="button"
      onClick={copiar}
      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-linea bg-panel px-3.5 text-sm font-bold transition hover:bg-realce"
    >
      <Icono nombre={copiado ? "check" : "copiar"} className="size-4" />
      {copiado ? "Copiado" : "Copiar texto"}
    </button>
  );
}

function ComoMedir() {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 id="medir" className="scroll-mt-20 font-titulo text-lg font-bold tracking-tight">
        Cómo medir si funciona
      </h2>
      <p className="mt-1 text-sm text-suave">Cada viernes, 10 minutos en las estadísticas de Instagram.</p>
      <ul className="mt-4 flex flex-col divide-y divide-linea">
        {METRICAS.map((m) => (
          <li key={m.que} className="py-3 first:pt-0 last:pb-0">
            <p className="text-sm font-medium">{m.que}</p>
            <p className="mt-0.5 text-sm text-suave">{m.para}</p>
            <p className="mt-0.5 text-xs text-suave">Dónde: {m.donde}</p>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}
