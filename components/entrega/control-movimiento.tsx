"use client";

import { useSyncExternalStore } from "react";
import { Boton, Icono } from "@/components/ui";
import { alCambiarPausa, estaPausado, pausar } from "@/lib/fondos/reproduccion";

// Pausa o reanuda el movimiento de los fondos animados en pantalla (vale para todas las vistas previas).
// Si el dispositivo pide menos movimiento no se muestra: ahí los fondos ya están quietos.
export function ControlMovimiento({ className = "" }: { className?: string }) {
  const pausado = useSyncExternalStore(alCambiarPausa, estaPausado, () => false);
  const quieto = useSyncExternalStore(
    (aviso) => {
      const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
      consulta.addEventListener("change", aviso);
      return () => consulta.removeEventListener("change", aviso);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
  if (quieto) return null;
  return (
    <Boton variante="sutil" className={className} aria-pressed={pausado} onClick={() => pausar(!pausado)}>
      <Icono nombre={pausado ? "play" : "pausa"} className="size-4" />
      {pausado ? "Reproducir movimiento" : "Pausar movimiento"}
    </Boton>
  );
}
