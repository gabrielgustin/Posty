"use client";

import { useId, useMemo } from "react";
import { validarDiseno, type AlineacionDiseno, type ColoresDiseno, type FondoDiseno, type NombreElemento } from "@/lib/diseno/esquema";
import type { Paleta, Variante } from "@/lib/marca";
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

// Lo que el diseño de una pieza le cambia a la plantilla. Sin diseño (o con uno inválido) no cambia nada:
// las plantillas solo agregan estilos cuando un valor difiere del de siempre, así las piezas viejas quedan
// idénticas. La posición, la visibilidad y la alineación son de la portada; el tamaño, de todas las láminas.
export interface Estilo {
  codigo: DisenoDeCodigo | null;
  colores: ColoresDiseno;
  // Capa oscura sobre la foto o el fondo clásico (en los de código la dibuja FondoDeCodigo).
  oscurecer: number;
  // Variante elegida para el fondo clásico de la portada.
  variante?: Variante;
  tam: (el: NombreElemento) => number;
  ver: (el: NombreElemento) => boolean;
  alineacion: (el: NombreElemento) => AlineacionDiseno;
}

const NEUTRO: Estilo = { codigo: null, colores: {}, oscurecer: 0, tam: () => 1, ver: () => true, alineacion: () => "izquierda" };

export function estiloDe(contenido: Contenido): Estilo {
  if (!contenido.diseno) return NEUTRO;
  const r = validarDiseno(contenido.diseno);
  if (!r.ok) return NEUTRO;
  const d = r.diseno;
  return {
    codigo: disenoDeCodigo(contenido),
    colores: d.colores,
    oscurecer: d.fondo.tipo === "codigo" && !contenido.imagen ? 0 : d.oscurecer,
    variante: d.fondo.tipo === "clasico" ? d.fondo.variante : undefined,
    tam: (el) => d.elementos[el].tamano,
    ver: (el) => d.elementos[el].visible,
    alineacion: (el) => d.elementos[el].alineacion,
  };
}

// Estilos de alineación de un bloque de texto de la portada, solo si no es la de siempre (izquierda).
export function alinear(a: AlineacionDiseno): React.CSSProperties {
  return a === "izquierda" ? {} : { textAlign: a === "centro" ? "center" : "right" };
}

// El logo se alinea como un bloque flexible; a la izquierda queda tal cual (sin envoltorio).
export function AlinearLogo({ alineacion, children }: { alineacion: AlineacionDiseno; children: React.ReactNode }) {
  if (alineacion === "izquierda") return children;
  return <div style={{ display: "flex", justifyContent: alineacion === "centro" ? "center" : "flex-end" }}>{children}</div>;
}

// Capa oscura detrás del contenido (sobre la foto o el color liso).
export function Capa({ opacidad }: { opacidad: number }) {
  if (opacidad <= 0) return null;
  return <div style={{ position: "absolute", inset: 0, zIndex: -1, background: `rgba(0,0,0,${opacidad})` }} />;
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
