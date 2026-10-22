"use client";

import { Escalado, esVideo } from "@/components/piezas/base";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { Miniatura } from "@/components/piezas/miniatura";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { escenasDe, laminasDe } from "@/lib/piezas";
import type { Estudio, Pieza } from "@/lib/tipos";

// Cuántas placas tiene una pieza.
export function cantidadDePlacas(pieza: Pieza) {
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  return vertical ? escenasDe(pieza).length : pieza.formato === "carrusel" ? laminasDe(pieza) : 1;
}

// Una placa de la pieza, a su tamaño de vista previa. Cada pieza trae sus placas en orden.
export function Placa({ estudio, pieza, indice }: { estudio: Estudio; pieza: Pieza; indice: number }) {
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

export function TiraDePlacas({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const vertical = pieza.formato === "historia" || pieza.formato === "reel";
  const cantidad = cantidadDePlacas(pieza);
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


// La portada de una pieza llenando su cuadro (recorte al centro): para grillas y círculos. Con placas propias usa la
// imagen original; si no, dibuja la plantilla.
export function Cuadro({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const portada = pieza.contenido.placas?.[0];
  if (portada && !esVideo(portada)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={portada} alt="" loading="lazy" decoding="async" className="size-full object-cover" />;
  }
  return (
    <span className="flex size-full items-center overflow-hidden">
      <span className="w-full">
        <Miniatura estudio={estudio} pieza={pieza} />
      </span>
    </span>
  );
}
