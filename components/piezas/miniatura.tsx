"use client";

import type { Estudio, Pieza } from "@/lib/tipos";
import { Escalado } from "./base";
import { LaminaCarrusel } from "./carrusel";
import { PlantillaPost, POST } from "./post";
import { EscenaVertical, VERTICAL } from "./vertical";

// Imagen quieta de una pieza: la portada, o la lámina que se pida de un carrusel.
export function Miniatura({
  estudio,
  pieza,
  lamina = 0,
  className = "",
}: {
  estudio: Estudio;
  pieza: Pieza;
  lamina?: number;
  className?: string;
}) {
  if (pieza.formato === "historia" || pieza.formato === "reel") {
    return (
      <Escalado ancho={VERTICAL.ancho} alto={VERTICAL.alto} className={className}>
        <EscenaVertical estudio={estudio} pieza={pieza} escena={{ tipo: "portada" }} />
      </Escalado>
    );
  }
  return (
    <Escalado ancho={POST.ancho} alto={POST.alto} className={className}>
      {pieza.formato === "carrusel" ? (
        <LaminaCarrusel estudio={estudio} pieza={pieza} indice={lamina} />
      ) : (
        <PlantillaPost estudio={estudio} pieza={pieza} />
      )}
    </Escalado>
  );
}
