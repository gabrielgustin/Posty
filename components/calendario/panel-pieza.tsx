"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, EtiquetaEstado, EtiquetaFormato, Icono } from "@/components/ui";
import { fechaCorta, fechaLarga } from "@/lib/fechas";
import { pedirContenido } from "@/lib/ia/cliente";
import { temaProhibido } from "@/lib/texto";
import type { Pieza } from "@/lib/tipos";

// Panel lateral (hoja inferior en el celular) para reprogramar una pieza o cambiarle el tema.
export function PanelPieza({ pieza, onCerrar }: { pieza: Pieza; onCerrar(): void }) {
  const { estudio, guardarPieza } = useEstudio();
  const [tema, setTema] = useState(pieza.tema);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onCerrar]);

  if (!estudio) return null;

  const limpio = tema.trim();
  const prohibido = temaProhibido(limpio, estudio.temasProhibidos);
  const temaCambio = limpio.length > 3 && limpio !== pieza.tema;
  const sugeridos = estudio.temasPermitidos.filter((t) => t !== pieza.tema).slice(0, 5);

  function reprogramar(cambios: Partial<Pick<Pieza, "fecha" | "hora">>) {
    const nueva = { ...pieza, ...cambios };
    if (!nueva.fecha || !nueva.hora) return;
    guardarPieza(
      nueva,
      "reprogramada",
      `Del ${fechaCorta(pieza.fecha)} ${pieza.hora} al ${fechaCorta(nueva.fecha)} ${nueva.hora}`,
    );
    setAviso("Nueva fecha guardada.");
  }

  async function guardarTema() {
    setGuardando(true);
    setAviso(null);
    try {
      const r = await pedirContenido(estudio!, { tema: limpio, formato: pieza.formato, area: pieza.area });
      guardarPieza(
        {
          ...pieza,
          tema: limpio,
          contenido: r.contenido,
          estado: "pendiente",
          comentario: undefined,
          version: pieza.version + 1,
          requiereRegenerar: false,
        },
        "tema",
        `Antes: ${pieza.tema}`,
      );
      setAviso("Tema actualizado. La pieza se rehízo y vuelve a quedar pendiente de aprobación.");
    } catch {
      setAviso("No se pudo rehacer la pieza con el tema nuevo. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 cursor-default bg-black/30" />
      <aside
        role="dialog"
        aria-label={pieza.tema}
        className="relative max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl bg-panel p-6 shadow-2xl animate-[subir_.22s_ease-out] md:max-h-none md:w-[420px] md:rounded-none md:border-l md:border-linea md:p-8 md:animate-[entrar-lateral_.22s_ease-out]"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <EtiquetaEstado estado={pieza.estado} />
            <EtiquetaFormato formato={pieza.formato} />
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mr-2 -mt-2 grid size-10 place-items-center rounded-xl text-suave hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="cerrar" />
          </button>
        </div>

        <h2 className="mt-4 text-xl font-semibold leading-snug tracking-tight">{pieza.tema}</h2>
        <p className="mt-1 text-sm text-suave first-letter:uppercase">
          {pieza.area} · {fechaLarga(pieza.fecha)}, {pieza.hora} h
        </p>

        {pieza.comentario && (
          <p className="mt-4 rounded-xl bg-realce px-3.5 py-3 text-sm">
            <span className="block text-xs text-suave">Comentario del estudio</span>
            {pieza.comentario}
          </p>
        )}

        <section className="mt-7">
          <h3 className="text-sm font-semibold">Reprogramar</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs text-suave">Día</span>
              <input
                type="date"
                className={CAMPO}
                value={pieza.fecha}
                onChange={(e) => reprogramar({ fecha: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-suave">Horario sugerido</span>
              <input
                type="time"
                className={CAMPO}
                value={pieza.hora}
                onChange={(e) => reprogramar({ hora: e.target.value })}
              />
            </label>
          </div>
        </section>

        <section className="mt-7">
          <h3 className="text-sm font-semibold">Cambiar el tema</h3>
          <textarea
            rows={2}
            className={`${CAMPO} mt-3`}
            value={tema}
            onChange={(e) => {
              setTema(e.target.value);
              setAviso(null);
            }}
          />
          {prohibido && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-red-100 px-3.5 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">
              <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
              <span>
                Este tema coincide con uno prohibido en el perfil del estudio: <strong>{prohibido}</strong>.
              </span>
            </p>
          )}
          {sugeridos.length > 0 && (
            <>
              <p className="mt-4 text-xs text-suave">Temas permitidos del estudio</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {sugeridos.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setTema(s);
                      setAviso(null);
                    }}
                    className="rounded-full border border-linea px-3 py-1.5 text-left text-sm hover:bg-realce"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          <Boton
            variante="primario"
            className="mt-5 w-full"
            disabled={!temaCambio || !!prohibido || guardando}
            onClick={guardarTema}
          >
            {guardando ? "Rehaciendo la pieza…" : "Guardar tema y rehacer la pieza"}
          </Boton>
        </section>

        <p aria-live="polite" className="mt-4 min-h-5 text-sm text-emerald-700 dark:text-emerald-300">
          {aviso}
        </p>

        <Link
          href={`/${estudio.slug}/aprobacion?pieza=${pieza.id}`}
          className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-linea text-sm font-medium hover:bg-realce"
        >
          Ver la pieza completa
        </Link>
      </aside>
    </div>
  );
}
