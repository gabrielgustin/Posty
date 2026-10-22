"use client";

import { useMemo } from "react";
import Link from "next/link";
import { BotonCopiar } from "@/components/entrega/entrega";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Encabezado, EtiquetaEstado, EtiquetaFormato, Icono, Tarjeta } from "@/components/ui";
import { descripcionDe } from "@/lib/exportar";
import { fechaCorta, hoyISO } from "@/lib/fechas";
import { armarResumen, sumarDias } from "@/lib/resumen";
import { FORMATOS, type Estudio, type Formato, type Pieza } from "@/lib/tipos";

// "2026-11-27" -> "27 de noviembre" (sin hora: se lee al mediodía UTC para que no cambie de día).
const diaYMes = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

const PLURALES: Record<Formato, string> = { post: "Posts", carrusel: "Carruseles", historia: "Historias", reel: "Reels" };

// Qué mirar en las estadísticas de Instagram para saber si el contenido funciona.
const METRICAS = [
  { que: "Guardados", donde: "Estadísticas de cada publicación", para: "El contenido útil se guarda: repetí esos temas." },
  { que: "Compartidos", donde: "Estadísticas de cada publicación", para: "Lo que se recomienda llega a gente nueva." },
  { que: "Visitas al perfil y toques en el link", donde: "Panel profesional → Estadísticas", para: "Mide el interés real en tu marca." },
  { que: "Alcance", donde: "Estadísticas de cada publicación", para: "A cuánta gente le llegó cada pieza." },
  { que: "Mensajes y comentarios", donde: "Bandeja de entrada", para: "Respondelos el mismo día: es lo que más acerca." },
];

export function Resumen() {
  const { listo, estudio, piezas } = useEstudio();
  const r = useMemo(() => armarResumen(piezas, hoyISO()), [piezas]);
  if (!listo || !estudio) return null;

  return (
    <>
      <Encabezado
        titulo="Resumen"
        descripcion="Todo tu plan de contenido de un vistazo: qué se publica, cuándo y con qué texto."
      />

      {r.total === 0 ? (
        <Tarjeta className="p-6 text-center">
          <p className="text-[15px] text-suave">Todavía no hay piezas en tu plan.</p>
          <Link href={`/${estudio.slug}/calendario`} className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">
            Armar el mes en el Calendario
          </Link>
        </Tarjeta>
      ) : (
        <div className="flex flex-col gap-4 md:gap-5">
          <Portada estudio={estudio} r={r} />
          {r.destacadas.length > 0 && <Destacadas estudio={estudio} piezas={r.destacadas} />}
          <Grilla estudio={estudio} piezas={r.grilla} />
          <Temas temas={r.temas} total={r.total} />
          <Semanas estudio={estudio} semanas={r.semanas} />
          <ComoMedir />
        </div>
      )}
    </>
  );
}

function Portada({ estudio, r }: { estudio: Estudio; r: ReturnType<typeof armarResumen> }) {
  const avance = Math.round((r.publicadas / r.total) * 100);
  return (
    <Tarjeta className="p-5 md:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-coral-profundo">
        Plan de @{estudio.usuario || estudio.slug}
      </p>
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
      {r.proxima && (
        <Link
          href={`/${estudio.slug}/entrega`}
          className="mt-5 flex items-center gap-3 rounded-xl border border-linea p-3 transition hover:bg-realce"
        >
          <span className="flex aspect-[9/16] w-10 shrink-0 items-center justify-center">
            <Miniatura estudio={estudio} pieza={r.proxima} className="rounded-md" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-wide text-suave">Lo próximo</span>
            <span className="block truncate text-sm font-medium">{r.proxima.tema}</span>
            <span className="block text-xs text-suave">
              {FORMATOS[r.proxima.formato]} · {fechaCorta(r.proxima.fecha)}, {r.proxima.hora} h
            </span>
          </span>
          <Icono nombre="derecha" className="size-4 shrink-0 text-suave" />
        </Link>
      )}
    </Tarjeta>
  );
}

function Destacadas({ estudio, piezas }: { estudio: Estudio; piezas: Pieza[] }) {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="font-titulo text-lg font-bold tracking-tight">Destacadas</h2>
      <p className="mt-1 text-sm text-suave">Quedan fijas en tu perfil, debajo de la descripción.</p>
      <ul className="mt-4 flex flex-wrap gap-4">
        {piezas.map((p) => (
          <li key={p.id} className="flex w-16 flex-col items-center gap-1.5 text-center">
            <span className="block size-16 overflow-hidden rounded-full border border-linea">
              <span className="block -mt-[20%]">
                <Miniatura estudio={estudio} pieza={p} />
              </span>
            </span>
            <span className="text-xs leading-tight">{p.tema}</span>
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
      <h2 className="font-titulo text-lg font-bold tracking-tight">Así se va a ver tu perfil</h2>
      <p className="mt-1 text-sm text-suave">Las publicaciones del feed, de la más nueva a la más vieja, como en Instagram.</p>
      <ul className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-1">
        {piezas.map((p) => (
          <li key={p.id} className="relative flex aspect-[4/5] items-center overflow-hidden bg-realce">
            <span className="w-full">
              <Miniatura estudio={estudio} pieza={p} />
            </span>
            {p.estado !== "publicada" && (
              <span
                className={`absolute left-1 top-1 rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  p.fecha < hoy ? "bg-amber-100 text-amber-900" : "bg-panel/90 text-tinta"
                }`}
              >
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

function Semanas({ estudio, semanas }: { estudio: Estudio; semanas: { lunes: string; piezas: Pieza[] }[] }) {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="font-titulo text-lg font-bold tracking-tight">Semana por semana</h2>
      <p className="mt-1 text-sm text-suave">Tocá una pieza para ver su texto y copiarlo.</p>
      <div className="mt-4 flex flex-col gap-6">
        {semanas.map((s) => (
          <section key={s.lunes} aria-label={`Semana del ${diaYMes(s.lunes)}`}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-suave">
              Semana del {diaYMes(s.lunes)} al {diaYMes(sumarDias(s.lunes, 6))}
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {s.piezas.map((p) => (
                <li key={p.id}>
                  <details className="group rounded-xl border border-linea">
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-2.5 [&::-webkit-details-marker]:hidden">
                      <span className="flex aspect-[9/16] w-9 shrink-0 items-center justify-center">
                        <Miniatura estudio={estudio} pieza={p} className="rounded" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.tema}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-xs text-suave">
                            {fechaCorta(p.fecha)} · {p.hora} h
                          </span>
                          <EtiquetaFormato formato={p.formato} />
                        </span>
                      </span>
                      <span className="hidden sm:block">
                        <EtiquetaEstado estado={p.estado} />
                      </span>
                      <Icono nombre="abajo" className="size-4 shrink-0 text-suave transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-linea p-3.5">
                      <span className="mb-2 block sm:hidden">
                        <EtiquetaEstado estado={p.estado} />
                      </span>
                      {descripcionDe(p) ? (
                        <p className="whitespace-pre-line text-sm leading-relaxed">{descripcionDe(p)}</p>
                      ) : (
                        <p className="text-sm text-suave">Esta pieza no lleva texto.</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {descripcionDe(p) && <BotonCopiar texto={descripcionDe(p)}>Copiar texto</BotonCopiar>}
                        <Link
                          href={`/${estudio.slug}/entrega`}
                          className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-suave underline underline-offset-4 hover:text-tinta"
                        >
                          Descargar en Entrega
                        </Link>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Tarjeta>
  );
}

function ComoMedir() {
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="font-titulo text-lg font-bold tracking-tight">Cómo medir si funciona</h2>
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
