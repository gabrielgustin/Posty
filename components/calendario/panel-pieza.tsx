"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EditorDiseno } from "@/components/editor/editor-diseno";
import { MarcoInstagram } from "@/components/instagram/marco";
import { useEstudio } from "@/components/proveedor-datos";
import { CAMPO, EtiquetaEstado, EtiquetaFormato, Icono } from "@/components/ui";
import { fechaCorta, fechaLarga } from "@/lib/fechas";
import { PLANES, porRevisar, type Pieza } from "@/lib/tipos";
import { FondoIAPieza } from "./fondo-ia";
import { MediosDeLaPieza } from "./medios-de-la-pieza";
import { tienePlacas } from "@/lib/piezas";

const ENLACE =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition";

// Panel lateral (hoja inferior en el celular) con la pieza tal como se va a ver,
// para reprogramarla o pasar a cambiarla.
export function PanelPieza({ pieza, medios = false, onCerrar }: { pieza: Pieza; medios?: boolean; onCerrar(): void }) {
  const { estudio, guardarPieza, eliminarPieza } = useEstudio();
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    // Con el editor abierto, Escape es del editor.
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && !editando && onCerrar();
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onCerrar, editando]);

  if (!estudio) return null;

  const cerrada = pieza.estado === "publicada" || pieza.estado === "descartada";

  function elegirFoto(src: string | undefined) {
    const { imagen: _anterior, ...resto } = pieza.contenido;
    void _anterior;
    // Si la portada era un fondo con IA, su diseño (colores medidos, capa oscura) ya no corresponde.
    if (resto.diseno?.fondo.tipo === "ia") delete resto.diseno;
    guardarPieza({ ...pieza, contenido: src ? { ...resto, imagen: src } : resto }, "editada", src ? "Eligió una foto propia" : "Quitó la foto");
  }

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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 cursor-default bg-black/30" />
      <aside
        role="dialog"
        aria-label={pieza.tema}
        className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-panel p-5 shadow-2xl animate-[subir_.22s_ease-out] md:max-h-none md:w-[440px] md:rounded-none md:border-l md:border-linea md:p-7 md:animate-[entrar-lateral_.22s_ease-out]"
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

        <h2 className="mt-3 text-lg font-semibold leading-snug tracking-tight">{pieza.tema}</h2>
        <p className="mt-1 text-sm text-suave first-letter:uppercase">
          {pieza.area} · {fechaLarga(pieza.fecha)}, {pieza.hora} h
        </p>

        <div className="mt-5">
          <MarcoInstagram estudio={estudio} pieza={pieza} />
        </div>

        {pieza.comentario && (
          <p className="mt-4 rounded-xl bg-realce px-3.5 py-3 text-sm">
            <span className="block text-xs text-suave">
              {pieza.estado === "descartada" ? "Motivo del descarte" : "Cambios pedidos"}
            </span>
            {pieza.comentario}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {!cerrada && !tienePlacas(pieza) && (
            <Link href={`/${estudio.slug}/aprobacion?pieza=${pieza.id}&corregir=1`} className={`${ENLACE} bg-coral font-titulo font-bold text-sobre-coral hover:brightness-95`}>
              <Icono nombre="editar" className="size-4" />
              Corregir con el asistente
            </Link>
          )}
          {!cerrada && !tienePlacas(pieza) && (
            <button type="button" onClick={() => setEditando(true)} className={`${ENLACE} border border-linea hover:bg-realce`}>
              <Icono nombre="editar" className="size-4" />
              Editar diseño
            </button>
          )}
          {porRevisar(pieza) && (
            <Link href={`/${estudio.slug}/aprobacion?pieza=${pieza.id}`} className={`${ENLACE} border border-linea hover:bg-realce`}>
              <Icono nombre="aprobar" className="size-4" />
              Ver en Aprobación
            </Link>
          )}
          {pieza.estado === "aprobada" && (
            <Link href={`/${estudio.slug}/entrega`} className={`${ENLACE} border border-linea hover:bg-realce`}>
              <Icono nombre="entrega" className="size-4" />
              Descargar para publicar
            </Link>
          )}
        </div>

        {!cerrada && (
          <div className="mt-7 empty:hidden">
            <MediosDeLaPieza key={pieza.id} pieza={pieza} pago={medios && PLANES[estudio.plan].fotosPropias} />
          </div>
        )}

        {!cerrada && medios && PLANES[estudio.plan].fotosPropias && <FondoIAPieza key={`ia-${pieza.id}`} pieza={pieza} />}

        {!cerrada && PLANES[estudio.plan].fotosPropias && (
          <section className="mt-7">
            <h3 className="text-sm font-semibold">Foto de la portada</h3>
            {(estudio.fotos ?? []).length > 0 ? (
              <>
                <p className="mt-1 text-xs text-suave">Elegí una de tus fotos para la portada de esta pieza.</p>
                <ul className="sin-barra -mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pb-1">
                  <li className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={!pieza.contenido.imagen}
                      onClick={() => elegirFoto(undefined)}
                      className={`grid size-16 place-items-center rounded-xl border text-xs font-medium ${
                        !pieza.contenido.imagen ? "border-tinta ring-2 ring-tinta/30" : "border-linea hover:bg-realce"
                      }`}
                    >
                      Sin foto
                    </button>
                  </li>
                  {(estudio.fotos ?? []).map((f) => (
                    <li key={f.id} className="shrink-0">
                      <button
                        type="button"
                        aria-pressed={pieza.contenido.imagen === f.src}
                        aria-label="Usar esta foto"
                        onClick={() => elegirFoto(f.src)}
                        className={`block size-16 overflow-hidden rounded-xl border ${
                          pieza.contenido.imagen === f.src ? "border-tinta ring-2 ring-tinta/30" : "border-linea"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.src} alt="" className="size-full object-cover" loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-1 text-sm text-suave">
                Todavía no cargaste fotos.{" "}
                <Link href={`/${estudio.slug}/perfil#fotos`} className="font-semibold underline underline-offset-4">
                  Subir fotos
                </Link>
              </p>
            )}
          </section>
        )}

        {!cerrada && (
          <section className="mt-7">
            <h3 className="text-sm font-semibold">Reprogramar</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs text-suave">Día</span>
                <input type="date" className={CAMPO} value={pieza.fecha} onChange={(e) => reprogramar({ fecha: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-suave">Horario</span>
                <input type="time" className={CAMPO} value={pieza.hora} onChange={(e) => reprogramar({ hora: e.target.value })} />
              </label>
            </div>
            <p aria-live="polite" className="mt-3 min-h-5 text-sm text-emerald-700 dark:text-emerald-300">
              {aviso}
            </p>
          </section>
        )}

        <section className="mt-9 border-t border-linea pt-4">
          {confirmando ? (
            <div role="alertdialog" aria-label="Confirmar eliminación" className="rounded-xl bg-realce p-4">
              <p className="text-sm">
                ¿Eliminar «{pieza.tema}»? No se puede deshacer.
                {(pieza.estado === "aprobada" || pieza.estado === "publicada") &&
                  ` Ya está ${pieza.estado === "aprobada" ? "aprobada" : "publicada"}.`}
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 flex-1 rounded-xl border border-linea px-4 text-sm font-medium hover:bg-panel">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    eliminarPieza(pieza);
                    onCerrar();
                  }}
                  className="min-h-11 flex-1 rounded-xl bg-tinta px-4 text-sm font-medium text-fondo hover:opacity-90"
                >
                  Sí, eliminar
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmando(true)} className="min-h-11 w-full rounded-xl px-4 text-sm font-medium text-suave transition hover:bg-realce hover:text-tinta">
              Eliminar pieza
            </button>
          )}
        </section>
      </aside>
      {editando && <EditorDiseno pieza={pieza} onCerrar={() => setEditando(false)} />}
    </div>
  );
}
