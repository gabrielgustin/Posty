"use client";

import { useId, useMemo } from "react";
import { validarDiseno, type ColoresDiseno, type FondoDiseno } from "@/lib/diseno/esquema";
import type { Paleta } from "@/lib/marca";
import { svgDeFondo } from "@/lib/fondos/registro";
import type { Lienzo } from "@/lib/fondos/tipos";
import type { Contenido, Estudio } from "@/lib/tipos";

type FondoCodigo = Extract<FondoDiseno, { tipo: "codigo" }>;

export interface DisenoDeCodigo {
  fondo: FondoCodigo;
  colores: ColoresDiseno;
  oscurecer: number;
}

// Solo las piezas con un diseño válido y fondo de código usan el render nuevo; el resto (piezas viejas,
// fondo clásico o foto) sigue con las plantillas de siempre. Si después se le puso una foto propia, gana la foto.
export function disenoDeCodigo(contenido: Contenido): DisenoDeCodigo | null {
  if (contenido.imagen || contenido.diseno?.fondo.tipo !== "codigo") return null;
  const r = validarDiseno(contenido.diseno);
  if (!r.ok || r.diseno.fondo.tipo !== "codigo") return null;
  return { fondo: r.diseno.fondo, colores: r.diseno.colores, oscurecer: r.diseno.oscurecer };
}

// Paleta de la plantilla con los colores que el diseño pisa.
export function conColores(p: Paleta, colores: ColoresDiseno): Paleta {
  return {
    ...p,
    ...(colores.texto ? { texto: colores.texto } : {}),
    ...(colores.suave ? { suave: colores.suave } : {}),
    ...(colores.acento ? { acento: colores.acento } : {}),
  };
}

// Fondo de código a pantalla completa, detrás del contenido (zIndex -1, como la foto). Es SVG en línea
// para que html-to-image lo exporte igual que se ve; la capa oscura, si hace falta, va encima.
export function FondoDeCodigo({
  estudio,
  fondo,
  oscurecer,
  lienzo,
}: {
  estudio: Estudio;
  fondo: FondoCodigo;
  oscurecer: number;
  lienzo: Lienzo;
}) {
  const prefijo = "f" + useId();
  const svg = useMemo(() => svgDeFondo(fondo, estudio, lienzo, prefijo), [fondo, estudio, lienzo, prefijo]);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: -1, overflow: "hidden" }}>
      {svg && <div style={{ position: "absolute", inset: 0, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />}
      {oscurecer > 0 && <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${oscurecer})` }} />}
    </div>
  );
}
