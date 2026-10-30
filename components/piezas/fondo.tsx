"use client";

import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from "react";
import { validarDiseno, type AlineacionDiseno, type ColoresDiseno, type FondoDiseno, type NombreElemento } from "@/lib/diseno/esquema";
import type { Paleta, Variante } from "@/lib/marca";
import { centroDe, estadoDeCapa, matrizASvg } from "@/lib/fondos/movimiento";
import { alAvanzarCuadro, faseDelReloj } from "@/lib/fondos/reproduccion";
import { movimientoDeFondo, svgDeFondo } from "@/lib/fondos/registro";
import type { Lienzo } from "@/lib/fondos/tipos";
import { estiloMarcador, lineasDe, partirTitulo } from "@/lib/resaltado";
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
  // Variante (o color extra de la marca) elegida para el fondo clásico de la portada.
  variante?: Variante;
  color?: string;
  // Si el logo va suelto: su punto en la portada (0 a 100 de izquierda a derecha y de arriba hacia abajo).
  logoLibre?: { x: number; y: number };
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
    color: d.fondo.tipo === "clasico" ? d.fondo.color : undefined,
    logoLibre: d.logoLibre ? { x: d.elementos.logo.x, y: d.elementos.logo.y } : undefined,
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
// Logo suelto en un punto cualquiera de la portada, dentro de los márgenes de la placa (x e y de 0 a 100).
export function LogoSuelto({ x, y, margenes, children }: { x: number; y: number; margenes: { izq: number; der: number; arr: number; abj: number }; children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        zIndex: 2,
        left: `calc(${margenes.izq}px + (100% - ${margenes.izq + margenes.der}px) * ${x / 100})`,
        top: `calc(${margenes.arr}px + (100% - ${margenes.arr + margenes.abj}px) * ${y / 100})`,
        transform: `translate(-${x}%, -${y}%)`,
      }}
    >
      {children}
    </div>
  );
}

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

// ¿La persona pidió menos movimiento en su dispositivo? En el servidor se asume que sí (no se mueve nada).
const MENOS_MOVIMIENTO = "(prefers-reduced-motion: reduce)";
function suscribirMenosMovimiento(aviso: () => void) {
  const consulta = window.matchMedia(MENOS_MOVIMIENTO);
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
}
const pideMenosMovimiento = () => window.matchMedia(MENOS_MOVIMIENTO).matches;

// Fondo de código a pantalla completa, detrás del contenido (zIndex -1, como la foto). Es SVG en línea
// para que html-to-image lo exporte igual que se ve; la capa oscura, si hace falta, va encima.
// Si el fondo es animable se mueve despacio y en bucle (reloj compartido con el botón de pausa), salvo que el
// dispositivo pida menos movimiento. Dentro de un contenedor con `data-sin-movimiento` (el que usa la
// exportación) queda quieto, así las imágenes siempre salen con el fondo en reposo.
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
  const caja = useRef<HTMLDivElement>(null);
  const svg = useMemo(() => svgDeFondo(fondo, estudio, lienzo, prefijo), [fondo, estudio, lienzo, prefijo]);
  const movimiento = useMemo(() => movimientoDeFondo(fondo, estudio, lienzo), [fondo, estudio, lienzo]);
  const menosMovimiento = useSyncExternalStore(suscribirMenosMovimiento, pideMenosMovimiento, () => true);

  useEffect(() => {
    const raiz = caja.current;
    if (!raiz || !svg || !movimiento || menosMovimiento || raiz.closest("[data-sin-movimiento]")) return;
    const capas = movimiento.capas.flatMap((c) => {
      const nodo = raiz.querySelector(`[data-capa="${c.capa}"]`);
      return nodo ? [{ c, nodo }] : [];
    });
    const centro = centroDe(lienzo.ancho, lienzo.alto);
    const aplicar = () => {
      const fase = faseDelReloj(movimiento.duracion);
      for (const { c, nodo } of capas) {
        const e = estadoDeCapa(c, fase, centro);
        nodo.setAttribute("transform", matrizASvg(e.matriz));
        nodo.setAttribute("opacity", e.opacidad.toFixed(3));
      }
    };
    // Solo se mueve mientras se ve en pantalla: las miniaturas fuera de la vista no gastan nada.
    let parar: (() => void) | null = null;
    const alVer = (visible: boolean) => {
      parar?.();
      parar = null;
      if (visible) {
        aplicar();
        parar = alAvanzarCuadro(aplicar);
      }
    };
    const observador =
      typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((e) => alVer(e[e.length - 1].isIntersecting));
    if (observador) observador.observe(raiz);
    else alVer(true);
    return () => {
      observador?.disconnect();
      parar?.();
      for (const { nodo } of capas) {
        nodo.removeAttribute("transform");
        nodo.removeAttribute("opacity");
      }
    };
  }, [svg, movimiento, menosMovimiento, lienzo]);

  return (
    <div ref={caja} data-fondo-codigo="" style={{ position: "absolute", inset: 0, zIndex: -1, overflow: "hidden" }}>
      {svg && <div style={{ position: "absolute", inset: 0, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />}
      {oscurecer > 0 && <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${oscurecer})` }} />}
    </div>
  );
}

// Título con una palabra destacada con marcador (usa el acento de la marca, con el contraste ajustado).
export function TituloResaltado({ titulo, resaltado, colores }: { titulo: string; resaltado?: string; colores: { texto: string; fondo: string; acento: string } }) {
  const partes = partirTitulo(titulo, resaltado);
  const estilo = partes && estiloMarcador(colores);
  if (!partes || !estilo) return <>{titulo}</>;
  return (
    <>
      {partes[0]}
      <span style={estilo}>{partes[1]}</span>
      {partes[2]}
    </>
  );
}

// Texto con un renglón por viñeta; `tam` es el tamaño de la letra.
export function Vinietas({ texto, acento, tam }: { texto: string; acento: string; tam: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: tam * 0.45 }}>
      {lineasDe(texto).map((l, i) => (
        <div key={i} style={{ display: "flex", gap: tam * 0.5, alignItems: "flex-start" }}>
          <span style={{ flexShrink: 0, width: tam * 0.3, height: tam * 0.3, marginTop: tam * 0.5, borderRadius: "50%", background: acento }} />
          <span>{l}</span>
        </div>
      ))}
    </div>
  );
}
