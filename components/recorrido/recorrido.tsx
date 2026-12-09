"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton } from "@/components/ui";
import { usePlataforma } from "@/components/plataforma";
import { conNombre } from "@/lib/plataforma";
import { hoyISO } from "@/lib/fechas";
import { debeMostrarse, PASOS } from "@/lib/recorrido";
import type { Estudio } from "@/lib/tipos";

// Recorrido guiado: resalta, de a uno, los botones reales del menú y explica para qué sirven. Se abre solo la primera vez
// (cuenta en prueba, y no si quien mira es la administración) y se puede abrir de nuevo con el evento EVENTO (Ayuda).
export const EVENTO_RECORRIDO = "posty:recorrido";

interface Caja {
  left: number;
  top: number;
  width: number;
  height: number;
}

// El botón del menú de esa sección que se ve ahora: el lateral en pantallas grandes, el de abajo en el celular.
function botonDelMenu(ruta: string): HTMLElement | null {
  const candidatos = document.querySelectorAll<HTMLElement>(`aside a[href$="/${ruta}"], nav a[href$="/${ruta}"]`);
  return [...candidatos].find((e) => e.getClientRects().length > 0) ?? null;
}

export function Recorrido({ estudio, automatico }: { estudio: Estudio; automatico: boolean }) {
  const { guardarEstudio } = useEstudio();
  const plataforma = usePlataforma();
  const router = useRouter();
  const [paso, setPaso] = useState<number | null>(null);
  const [caja, setCaja] = useState<Caja | null>(null);
  const [angosto, setAngosto] = useState(false);
  const yaAbierto = useRef(false);

  // Se abre solo, una vez por carga, si corresponde.
  useEffect(() => {
    if (!automatico || yaAbierto.current || !debeMostrarse(estudio, hoyISO())) return;
    yaAbierto.current = true;
    const espera = setTimeout(() => setPaso(0), 700);
    return () => clearTimeout(espera);
  }, [automatico, estudio]);

  // Y a pedido (Ayuda).
  useEffect(() => {
    const abrir = () => setPaso(0);
    window.addEventListener(EVENTO_RECORRIDO, abrir);
    return () => window.removeEventListener(EVENTO_RECORRIDO, abrir);
  }, []);

  const cerrar = useCallback(() => {
    setPaso(null);
    // Se anota que ya lo vio, así no vuelve a abrirse solo (solo en cuentas de prueba: en las demás no hace falta).
    if (estudio.estado === "prueba" && !estudio.recorridoVisto) guardarEstudio({ ...estudio, recorridoVisto: hoyISO() });
  }, [estudio, guardarEstudio]);

  const actual = paso === null ? null : PASOS[paso];

  // Dónde está el botón resaltado; se vuelve a medir si cambia el tamaño de la ventana.
  useLayoutEffect(() => {
    if (!actual?.ruta) return;
    const medir = () => {
      setAngosto(window.innerWidth < 768);
      const el = botonDelMenu(actual.ruta!);
      if (!el) return setCaja(null);
      const r = el.getBoundingClientRect();
      setCaja({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [actual]);

  const adelante = useCallback(() => setPaso((p) => (p === null ? p : p + 1 < PASOS.length ? p + 1 : p)), []);
  const atras = useCallback(() => setPaso((p) => (p === null ? p : Math.max(0, p - 1))), []);

  useEffect(() => {
    if (paso === null) return;
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
      else if (e.key === "ArrowRight") adelante();
      else if (e.key === "ArrowLeft") atras();
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, [paso === null, cerrar, adelante, atras]); // eslint-disable-line react-hooks/exhaustive-deps

  if (paso === null || !actual) return null;
  const ultimo = paso === PASOS.length - 1;
  const conFoco = Boolean(actual.ruta && caja);
  // Con el menú abajo (celular) la tarjeta va arriba, para no tapar el botón; con el menú al costado, a su derecha.
  const ubicacion: React.CSSProperties = !conFoco
    ? {}
    : angosto
      ? { top: "4.5rem", left: "0.75rem", right: "0.75rem" }
      : { left: caja!.left + caja!.width + 20, top: Math.max(16, Math.min(caja!.top - 8, window.innerHeight - 340)) };

  function irAhora() {
    const ruta = actual!.ruta ?? "calendario";
    cerrar();
    router.push(`/${estudio.slug}/${ruta}`);
  }

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="presentation">
      {conFoco ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-xl border-2 border-coral transition-all duration-300"
          style={{
            left: caja!.left - 4,
            top: caja!.top - 4,
            width: caja!.width + 8,
            height: caja!.height + 8,
            boxShadow: "0 0 0 9999px rgba(31, 58, 52, 0.62)",
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-tinta/60 backdrop-blur-[2px]" />
      )}
      {/* Frena los toques sobre la página mientras dura el recorrido (el botón resaltado también). */}
      <div className="absolute inset-0" />
      <div className={conFoco ? "absolute" : "absolute inset-0 flex items-center justify-center p-4"} style={ubicacion}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recorrido-titulo"
          aria-describedby="recorrido-texto"
          className={`relative animate-[subir_.22s_ease-out] rounded-3xl bg-panel p-6 shadow-2xl ${conFoco && !angosto ? "w-[22rem] max-w-[calc(100vw-18rem)]" : "w-full max-w-md"}`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-coral-profundo" aria-live="polite">
            Paso {paso + 1} de {PASOS.length}
          </p>
          <h2 id="recorrido-titulo" className="mt-1.5 font-titulo text-xl font-bold tracking-tight">
            {conNombre(actual.titulo, plataforma)}
          </h2>
          <p id="recorrido-texto" className="mt-2 text-[15px] leading-relaxed text-suave">
            {conNombre(actual.texto, plataforma)}
          </p>
          <div className="mt-4 flex items-center gap-1.5" aria-hidden>
            {PASOS.map((p, i) => (
              <span key={p.id} className={`h-1.5 rounded-full transition-all ${i === paso ? "w-5 bg-coral" : i < paso ? "w-1.5 bg-tinta/40" : "w-1.5 bg-linea"}`} />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {paso > 0 && <Boton onClick={atras}>Atrás</Boton>}
            {ultimo ? (
              <Boton variante="primario" autoFocus onClick={irAhora} className="min-h-11">
                {actual.ir}
              </Boton>
            ) : (
              <Boton variante="primario" autoFocus onClick={adelante} className="min-h-11">
                {paso === 0 ? "Empezar" : "Siguiente"}
              </Boton>
            )}
            {!ultimo && (
              <button type="button" onClick={cerrar} className="ml-auto min-h-10 px-2 text-sm text-suave underline underline-offset-4 hover:text-tinta">
                Saltar recorrido
              </button>
            )}
            {ultimo && (
              <button type="button" onClick={cerrar} className="ml-auto min-h-10 px-2 text-sm text-suave underline underline-offset-4 hover:text-tinta">
                Cerrar
              </button>
            )}
          </div>
          {actual.ruta && actual.ir && !ultimo && (
            <button type="button" onClick={irAhora} className="mt-2 min-h-10 text-sm font-medium underline underline-offset-4">
              {actual.ir} ahora
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
