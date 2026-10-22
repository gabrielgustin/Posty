"use client";

import Link from "next/link";
import { EVENTO_RECORRIDO } from "@/components/recorrido/recorrido";
import { Boton, Icono, Tarjeta } from "@/components/ui";
import { usePlataforma } from "@/components/plataforma";
import { pendientes } from "@/lib/perfil";
import type { Estudio, Evento, Pieza } from "@/lib/tipos";

// Con menos de este avance el perfil todavía no alcanza para que el contenido suene a la marca.
const PERFIL_SUFICIENTE = 50;

// Primeros pasos de una cuenta nueva. Se tildan solos según lo que hay cargado y la
// tarjeta desaparece cuando están los cuatro.
export function PrimerosPasos({
  estudio,
  piezas,
  historial,
  armando,
  onArmarMes,
}: {
  estudio: Estudio;
  piezas: Pieza[];
  historial: Evento[];
  armando: boolean;
  onArmarMes(): void;
}) {
  const plataforma = usePlataforma();
  const base = `/${estudio.slug}`;
  const vigentes = piezas.filter((p) => p.estado !== "descartada");
  const pasos = [
    {
      clave: "perfil",
      titulo: "Completá tu perfil",
      detalle: "Contanos de tu negocio y de cómo hablás, así el contenido suena a vos.",
      hecho: pendientes(estudio).porcentaje >= PERFIL_SUFICIENTE,
      accion: (
        <Link href={`${base}/perfil`} className={ENLACE}>
          Ir al perfil
        </Link>
      ),
    },
    {
      clave: "mes",
      titulo: "Armá tu primer mes",
      detalle: `${plataforma.nombre} planifica las publicaciones y las historias según tu plan.`,
      hecho: vigentes.length > 0,
      accion: (
        <Boton variante="primario" onClick={onArmarMes} disabled={armando}>
          <Icono nombre="generar" className="size-4" />
          {armando ? "Armando el mes…" : "Armar mi mes"}
        </Boton>
      ),
    },
    {
      clave: "aprobar",
      titulo: "Revisá y aprobá",
      detalle: "Nada sale sin tu visto bueno. Mirá cada pieza y aprobala o pedí cambios.",
      hecho: piezas.some((p) => p.estado === "aprobada" || p.estado === "publicada"),
      accion: (
        <Link href={`${base}/aprobacion`} className={ENLACE}>
          Ir a aprobación
        </Link>
      ),
    },
    {
      clave: "descargar",
      titulo: "Descargá y publicá",
      detalle: "Bajá las imágenes, copiá el texto y subilo a tus redes en el horario sugerido.",
      hecho: piezas.some((p) => p.estado === "publicada") || historial.some((h) => h.accion === "descargada"),
      accion: (
        <Link href={`${base}/entrega`} className={ENLACE}>
          Ir a entrega
        </Link>
      ),
    },
  ];

  if (pasos.every((p) => p.hecho)) return null;
  const actual = pasos.findIndex((p) => !p.hecho);
  const hechos = pasos.filter((p) => p.hecho).length;

  return (
    <Tarjeta className="mb-4 p-4 md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold">Tu primer mes, en 4 pasos</h2>
        <span className="text-xs tabular-nums text-suave">{hechos} de 4</span>
      </div>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVENTO_RECORRIDO))}
        className="mt-1 min-h-10 text-sm font-medium text-suave underline underline-offset-4 hover:text-tinta"
      >
        Ver el recorrido guiado
      </button>
      <ol className="mt-4 flex flex-col gap-3">
        {pasos.map((paso, i) => {
          const esActual = i === actual;
          return (
            <li key={paso.clave} className="flex items-start gap-3">
              <span
                className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
                  paso.hecho
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : esActual
                      ? "border-coral-profundo text-coral-profundo"
                      : "border-linea text-suave"
                }`}
              >
                {paso.hecho ? <Icono nombre="check" className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${paso.hecho ? "text-suave line-through" : ""}`}>{paso.titulo}</p>
                {esActual && (
                  <>
                    <p className="mt-0.5 text-sm text-suave">{paso.detalle}</p>
                    <div className="mt-3">{paso.accion}</div>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Tarjeta>
  );
}

const ENLACE =
  "inline-flex min-h-10 items-center justify-center rounded-xl bg-coral px-4 font-titulo text-sm font-bold text-sobre-coral transition hover:brightness-95";
