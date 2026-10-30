"use client";

import { useEffect, useState } from "react";
import { analizarPixeles, quitarFondoBlanco, type InfoLogo } from "@/lib/logo";

// Parte del navegador del análisis del logo: lee la imagen en un canvas chico y recuerda el resultado por dirección.
const cache = new Map<string, InfoLogo>();
const pendientes = new Map<string, Promise<InfoLogo | undefined>>();
const LADO = 160;

function cargar(src: string): Promise<{ datos: ImageData } | undefined> {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.crossOrigin = "anonymous";
    imagen.onload = () => {
      const escala = Math.min(1, LADO / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.max(1, Math.round(imagen.width * escala));
      lienzo.height = Math.max(1, Math.round(imagen.height * escala));
      const ctx = lienzo.getContext("2d", { willReadFrequently: true });
      if (!ctx) return resolver(undefined);
      ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      try {
        resolver({ datos: ctx.getImageData(0, 0, lienzo.width, lienzo.height) });
      } catch {
        resolver(undefined); // imagen de otro origen sin permiso: no se puede leer
      }
    };
    imagen.onerror = () => resolver(undefined);
    imagen.src = src;
  });
}

export function analizarLogo(src: string): Promise<InfoLogo | undefined> {
  if (!src) return Promise.resolve(undefined);
  const hecho = cache.get(src);
  if (hecho) return Promise.resolve(hecho);
  let p = pendientes.get(src);
  if (!p) {
    p = cargar(src).then((r) => {
      if (!r) return undefined;
      const info = analizarPixeles(r.datos.data, r.datos.width, r.datos.height);
      cache.set(src, info);
      return info;
    });
    pendientes.set(src, p);
  }
  return p;
}

// Lo ya analizado, sin esperar (para dibujar en el acto, p. ej. al exportar después de `analizarLogo`).
export const infoDeLogo = (src: string) => cache.get(src);

export function useInfoLogo(src: string): InfoLogo | undefined {
  const [info, setInfo] = useState<InfoLogo | undefined>(() => cache.get(src));
  useEffect(() => {
    let vivo = true;
    void analizarLogo(src).then((i) => vivo && setInfo(i));
    return () => {
      vivo = false;
    };
  }, [src]);
  return src ? (info ?? cache.get(src)) : undefined;
}

// Devuelve el logo (PNG en base64) con el recuadro blanco vuelto transparente, a su tamaño completo.
export async function logoSinFondoBlanco(src: string): Promise<string | undefined> {
  const imagen = new Image();
  imagen.crossOrigin = "anonymous";
  const ok = await new Promise<boolean>((r) => {
    imagen.onload = () => r(true);
    imagen.onerror = () => r(false);
    imagen.src = src;
  });
  if (!ok) return undefined;
  const lienzo = document.createElement("canvas");
  lienzo.width = imagen.width;
  lienzo.height = imagen.height;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) return undefined;
  ctx.drawImage(imagen, 0, 0);
  const d = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  d.data.set(quitarFondoBlanco(d.data, lienzo.width, lienzo.height));
  ctx.putImageData(d, 0, 0);
  cache.delete(src);
  return lienzo.toDataURL("image/png");
}
