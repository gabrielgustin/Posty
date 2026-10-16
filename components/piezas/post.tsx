"use client";

import { fuentes, paleta, variantePorId } from "@/lib/marca";
import type { Estudio, Pieza } from "@/lib/tipos";
import { FondoFoto, LogoEstudio, SOBRE_FOTO, Simbolo } from "./base";
import { conColores, disenoDeCodigo, FondoDeCodigo } from "./fondo";

export const POST = { ancho: 1080, alto: 1350 };

export function tamanioTitulo(titulo: string, base: number) {
  if (titulo.length > 58) return base * 0.72;
  if (titulo.length > 38) return base * 0.84;
  return base;
}

// Publicación fija 4:5. Se dibuja a 1080 × 1350 px.
export function PlantillaPost({
  estudio,
  pieza,
  refNodo,
}: {
  estudio: Estudio;
  pieza: Pick<Pieza, "id" | "area" | "contenido">;
  refNodo?: React.Ref<HTMLDivElement>;
}) {
  // Con un fondo de código, el diseño manda: su variante, sus colores ajustados y su capa.
  const codigo = disenoDeCodigo(pieza.contenido);
  const foto = pieza.contenido.imagen;
  const p = codigo
    ? conColores(paleta(estudio, codigo.fondo.variante ?? variantePorId(pieza.id)), codigo.colores)
    : foto
      ? { ...paleta(estudio, variantePorId(pieza.id)), ...SOBRE_FOTO }
      : paleta(estudio, variantePorId(pieza.id));
  const f = fuentes(estudio);
  const { titulo, bajada, puntos, cierre } = pieza.contenido;

  return (
    <div
      ref={refNodo}
      style={{
        width: POST.ancho,
        height: POST.alto,
        background: p.fondo,
        color: p.texto,
        fontFamily: f.texto,
        padding: 88,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
      }}
    >
      {codigo ? (
        <FondoDeCodigo estudio={estudio} fondo={codigo.fondo} oscurecer={codigo.oscurecer} lienzo={POST} />
      ) : foto ? (
        <FondoFoto src={foto} />
      ) : (
        <div style={{ position: "absolute", right: -150, bottom: -150, opacity: 0.1 }}>
          <Simbolo estudio={estudio} alto={620} color={p.texto} acento={p.acento} />
        </div>
      )}

      <LogoEstudio estudio={estudio} alto={64} color={p.texto} />

      <div style={{ marginTop: "auto", position: "relative" }}>
        <div
          style={{
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: p.acento,
          }}
        >
          {pieza.area}
        </div>
        <div
          style={{
            marginTop: 28,
            fontFamily: f.titulo,
            fontSize: tamanioTitulo(titulo, 92),
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: "-0.02em",
            textWrap: "balance",
          }}
        >
          {titulo}
        </div>
        <div style={{ marginTop: 28, fontSize: 38, lineHeight: 1.3, color: p.suave }}>{bajada}</div>

        <div style={{ marginTop: 56, display: "flex", flexDirection: "column", gap: 22 }}>
          {puntos.slice(0, 4).map((punto, i) => (
            <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
              <span style={{ fontSize: 30, fontWeight: 700, color: p.acento, minWidth: 40 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontSize: 36, fontWeight: 500, lineHeight: 1.25 }}>{punto.titulo}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          marginTop: 64,
          paddingTop: 32,
          borderTop: `2px solid ${p.acento}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 40,
          fontSize: 26,
          color: p.suave,
          position: "relative",
        }}
      >
        <span style={{ lineHeight: 1.3 }}>{cierre}</span>
        <span style={{ fontWeight: 600, color: p.texto, whiteSpace: "nowrap" }}>@{estudio.usuario}</span>
      </div>
    </div>
  );
}
