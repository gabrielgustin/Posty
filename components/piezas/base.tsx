"use client";

import { useEffect, useRef, useState } from "react";
import { fuentes } from "@/lib/marca";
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

export function LogoEstudio({
  estudio,
  alto = 40,
  color = "currentColor",
  soloSimbolo = false,
}: {
  estudio: Estudio;
  alto?: number;
  color?: string;
  soloSimbolo?: boolean;
}) {
  if (estudio.logo.tipo === "imagen") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={estudio.logo.src} alt={estudio.nombre} style={{ height: alto, width: "auto", maxWidth: alto * 5 }} />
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
