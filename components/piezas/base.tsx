"use client";

import { useEffect, useRef, useState } from "react";
import { fuentes } from "@/lib/marca";
import { googleDeClave } from "@/lib/fuentes-google";
import { cssDePropias } from "@/lib/fuentes-propias";
import { necesitaPlaca } from "@/lib/logo";
import { useInfoLogo } from "@/lib/logo-cliente";
import type { Estudio } from "@/lib/tipos";

// Las plantillas se dibujan siempre a tamaño real (1080 px de ancho) y se
// achican con una transformación para la vista previa. Así el PNG exportado
// sale idéntico a lo que se ve en pantalla.
export function Escalado({
  ancho,
  alto,
  className = "",
  children,
}: {
  ancho: number;
  alto: number;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new ResizeObserver(([entrada]) => setEscala(entrada.contentRect.width / ancho));
    observador.observe(el);
    return () => observador.disconnect();
  }, [ancho]);

  return (
    <div
      ref={ref}
      className={`relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: `${ancho} / ${alto}` }}
    >
      <div
        style={{
          width: ancho,
          height: alto,
          transform: `scale(${escala})`,
          transformOrigin: "top left",
          visibility: escala ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Colores del texto cuando la pieza lleva una foto propia de fondo: siempre claros sobre la foto oscurecida.
export const SOBRE_FOTO = { fondo: "#1B1B1B", texto: "#FFFFFF", suave: "rgba(255,255,255,0.88)", acento: "#FFFFFF" };

// Foto de la marca a pantalla completa, oscurecida hacia abajo para que el texto se lea. Va detrás del
// contenido (zIndex -1), así que la plantilla que la usa tiene que crear su propio contexto (isolation).
export function FondoFoto({ src }: { src: string }) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: -1, background: SOBRE_FOTO.fondo }}>
      {/* crossOrigin: hace falta para poder exportar la pieza a imagen con una foto de otra dirección. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        crossOrigin="anonymous"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.5) 45%, rgba(0,0,0,0.82) 100%)",
        }}
      />
    </div>
  );
}

export function Simbolo({
  estudio,
  alto,
  color,
  acento,
}: {
  estudio: Estudio;
  alto: number;
  color: string;
  acento: string;
}) {
  if (estudio.logo.tipo === "imagen") return null;
  if (estudio.logo.simbolo === "asterisco") {
    return (
      <svg width={alto} height={alto} viewBox="0 0 40 40" fill="none" aria-hidden>
        {[0, 60, 120].map((giro) => (
          <line
            key={giro}
            x1="20"
            y1="5"
            x2="20"
            y2="35"
            stroke={acento}
            strokeWidth="5.5"
            strokeLinecap="round"
            transform={`rotate(${giro} 20 20)`}
          />
        ))}
      </svg>
    );
  }
  return (
    <svg width={alto} height={alto} viewBox="0 0 40 40" fill="none" aria-hidden>
      <circle cx="20" cy="20" r="18" stroke={color} strokeWidth="1.5" />
      <text
        x="20"
        y="27.5"
        textAnchor="middle"
        fontSize="21"
        fontWeight="600"
        fill={acento}
        style={{ fontFamily: fuentes(estudio).titulo }}
      >
        {estudio.nombre.replace(/^Estudio\s+/i, "").charAt(0).toUpperCase()}
      </text>
    </svg>
  );
}

// Define las tipografías propias de la marca para las piezas. React lo sube al <head> una sola vez por marca, y desde ahí
// también las toma la exportación a PNG para embeberlas.
export function FuentesPropias({ estudio }: { estudio: Estudio }) {
  const css = cssDePropias(estudio);
  // Google Fonts: se pide el CSS a nuestro servidor solo de las que la pieza usa (no las cuatro de la marca).
  const usadas = [...new Set([estudio.tipografia, estudio.tipografiaTexto].map((c) => googleDeClave(estudio, c)).filter((n): n is string => !!n))];
  if (!css && usadas.length === 0) return null;
  return (
    <>
      {css && (
        <style href={`fp-${estudio.id}-${(estudio.fuentesPropias ?? []).map((f) => f.id).join("-")}`} precedence="fuentes">
          {css}
        </style>
      )}
      {usadas.map((nombre) => (
        <link key={nombre} rel="stylesheet" href={`/api/fuentes?familia=${encodeURIComponent(nombre)}`} precedence="fuentes" />
      ))}
    </>
  );
}

export function LogoEstudio({
  estudio,
  alto = 40,
  color = "currentColor",
  soloSimbolo = false,
  sobre,
}: {
  estudio: Estudio;
  alto?: number;
  color?: string;
  soloSimbolo?: boolean;
  // Color del fondo sobre el que va: si el logo no se ve bien ahí (recuadro blanco o poco contraste), va sobre una placa clara.
  sobre?: string;
}) {
  const src = estudio.logo.tipo === "imagen" ? estudio.logo.src : "";
  const info = useInfoLogo(src);
  // Un logo de imagen todavía sin cargar (src vacío) se dibuja solo con el nombre de la marca.
  if (estudio.logo.tipo === "imagen" && src) {
    if (sobre && necesitaPlaca(info, sobre)) {
      const margen = alto * 0.13;
      return (
        <span style={{ display: "inline-flex", background: "#FFFFFF", borderRadius: alto * 0.2, padding: margen, boxShadow: "0 1px 6px rgba(0,0,0,0.18)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={estudio.nombre} style={{ height: alto - margen * 2, width: "auto", maxWidth: alto * 4.5 }} />
        </span>
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={estudio.nombre} style={{ height: alto, width: "auto", maxWidth: alto * 5 }} />
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: alto * 0.3, color, fontFamily: fuentes(estudio).titulo }}>
      <Simbolo estudio={estudio} alto={alto} color={color} acento={estudio.colores.acento} />
      {!soloSimbolo && (
        <div style={{ lineHeight: 1 }}>
          <div style={{ fontSize: alto * 0.56, fontWeight: 600, letterSpacing: "-0.01em" }}>{estudio.nombre}</div>
          {estudio.bajada && (
            <div
              style={{
                marginTop: alto * 0.14,
                fontSize: alto * 0.23,
                fontWeight: 500,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                opacity: 0.75,
              }}
            >
              {estudio.bajada}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Una placa ya diseñada (imagen o video subido), al tamaño real de la pieza. La escala la pone `Escalado`.
export const esVideo = (src: string) => /\.(mp4|webm|mov)(\?|$)/i.test(src);

export function PlacaPropia({ src, ancho, alto }: { src: string; ancho: number; alto: number }) {
  const estilo = { display: "block", width: ancho, height: alto, objectFit: "cover" } as const;
  if (esVideo(src)) return <video src={src} width={ancho} height={alto} style={estilo} autoPlay muted loop playsInline preload="metadata" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={ancho} height={alto} loading="lazy" decoding="async" style={estilo} />;
}
