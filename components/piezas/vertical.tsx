"use client";

import { fuentes, paleta, type Variante } from "@/lib/marca";
import type { Escena } from "@/lib/piezas";
import type { Estudio, Pieza } from "@/lib/tipos";
import { FondoFoto, LogoEstudio, SOBRE_FOTO, Simbolo } from "./base";
import { conColores, disenoDeCodigo, FondoDeCodigo } from "./fondo";
import { tamanioTitulo } from "./post";

export const VERTICAL = { ancho: 1080, alto: 1920 };

// Una escena de historia o reel (1080 × 1920). Con `animada` los bloques entran
// de a uno; sin animar se dibuja el cuadro final, que es el que se exporta.
// El contenido deja libres las franjas superior e inferior, donde Instagram
// superpone sus controles.
export function EscenaVertical({
  estudio,
  pieza,
  escena,
  animada = false,
  sobreVideo = false,
}: {
  estudio: Estudio;
  pieza: Pick<Pieza, "area" | "formato" | "contenido">;
  escena: Escena;
  animada?: boolean;
  // Escena sin fondo, con texto claro, para superponerla a un clip de video al exportar el reel.
  sobreVideo?: boolean;
}) {
  const { titulo, bajada, puntos, cierre } = pieza.contenido;
  const variante: Variante =
    escena.tipo === "lista" ? "fondo" : escena.tipo === "punto" ? (escena.indice % 2 === 0 ? "fondo" : "secundario") : "primario";
  // Un fondo de código se repite en todas las escenas (salvo sobre el clip del reel, que va sin fondo).
  const codigo = sobreVideo ? null : disenoDeCodigo(pieza.contenido);
  // La foto propia va solo en la portada de la historia o del reel.
  const foto = escena.tipo === "portada" ? pieza.contenido.imagen : undefined;
  const p = codigo
    ? conColores(paleta(estudio, codigo.fondo.variante ?? "primario"), codigo.colores)
    : foto || sobreVideo
      ? { ...paleta(estudio, variante), ...SOBRE_FOTO }
      : paleta(estudio, variante);
  const f = fuentes(estudio);
  let orden = 0;
  const entra = (extra: React.CSSProperties = {}): React.CSSProperties =>
    animada ? { ...extra, animation: `entrar-bloque .7s cubic-bezier(.2,.8,.2,1) ${orden++ * 0.16 + 0.1}s both` } : extra;

  return (
    <div
      style={{
        width: VERTICAL.ancho,
        height: VERTICAL.alto,
        background: sobreVideo ? "transparent" : p.fondo,
        color: p.texto,
        fontFamily: f.texto,
        padding: "270px 96px 330px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
      }}
    >
      {sobreVideo ? null : codigo ? (
        <FondoDeCodigo estudio={estudio} fondo={codigo.fondo} oscurecer={codigo.oscurecer} lienzo={VERTICAL} />
      ) : foto ? (
        <FondoFoto src={foto} />
      ) : (
        <div
          style={{
            position: "absolute",
            right: -220,
            bottom: 180,
            opacity: 0.09,
            ...(animada ? { animation: "girar-lento 40s linear infinite" } : {}),
          }}
        >
          <Simbolo estudio={estudio} alto={860} color={p.texto} acento={p.acento} />
        </div>
      )}

      {escena.tipo === "portada" && (
        <div style={{ position: "relative" }}>
          <div style={entra()}>
            <LogoEstudio estudio={estudio} alto={76} color={p.texto} />
          </div>
          <div
            style={entra({
              marginTop: 150,
              fontSize: 32,
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: p.acento,
            })}
          >
            {pieza.area}
          </div>
          <div
            style={entra({
              marginTop: 36,
              fontFamily: f.titulo,
              fontSize: tamanioTitulo(titulo, 128),
              fontWeight: 700,
              lineHeight: 1.03,
              letterSpacing: "-0.025em",
              textWrap: "balance",
            })}
          >
            {titulo}
          </div>
          <div style={entra({ marginTop: 44, fontSize: 50, lineHeight: 1.3, color: p.suave })}>{bajada}</div>
        </div>
      )}

      {escena.tipo === "lista" && (
        <div style={{ position: "relative" }}>
          <div style={entra({ fontFamily: f.titulo, fontSize: 58, fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em", textWrap: "balance" })}>
            {titulo}
          </div>
          <div style={{ marginTop: 80, display: "flex", flexDirection: "column", gap: 62 }}>
            {puntos.map((punto, i) => (
              <div key={i} style={entra({ display: "flex", gap: 36 })}>
                <span
                  style={{
                    flexShrink: 0,
                    width: 84,
                    height: 84,
                    borderRadius: 999,
                    background: p.acento,
                    color: p.fondo,
                    fontSize: 40,
                    fontWeight: 700,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {i + 1}
                </span>
                <div>
                  <div style={{ fontFamily: f.titulo, fontSize: 60, fontWeight: 700, lineHeight: 1.12, letterSpacing: "-0.015em" }}>{punto.titulo}</div>
                  {punto.texto && <div style={{ marginTop: 14, fontSize: 40, lineHeight: 1.32, color: p.suave }}>{punto.texto}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {escena.tipo === "punto" && (
        <div style={{ position: "relative" }}>
          <div style={entra({ fontFamily: f.titulo, fontSize: 300, fontWeight: 700, lineHeight: 0.85, color: p.acento, letterSpacing: "-0.05em" })}>
            {String(escena.indice + 1).padStart(2, "0")}
          </div>
          <div
            style={entra({
              marginTop: 64,
              fontFamily: f.titulo,
              fontSize: tamanioTitulo(escena.punto.titulo, 124),
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: "-0.025em",
              textWrap: "balance",
            })}
          >
            {escena.punto.titulo}
          </div>
          {escena.punto.texto && (
            <div style={entra({ marginTop: 44, fontSize: 50, lineHeight: 1.32, color: p.suave, textWrap: "pretty" })}>
              {escena.punto.texto}
            </div>
          )}
        </div>
      )}

      {escena.tipo === "cierre" && (
        <div style={{ position: "relative" }}>
          <div style={entra({ width: 110, height: 10, background: p.acento, borderRadius: 10 })} />
          <div
            style={entra({
              marginTop: 56,
              fontFamily: f.titulo,
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              textWrap: "balance",
            })}
          >
            {cierre}
          </div>
          <div style={entra({ marginTop: 110 })}>
            <LogoEstudio estudio={estudio} alto={92} color={p.texto} />
          </div>
          <div style={entra({ marginTop: 36, fontSize: 40, fontWeight: 600 })}>@{estudio.usuario}</div>
          {estudio.aclaracion && (
            <div style={entra({ marginTop: 70, fontSize: 32, lineHeight: 1.4, color: p.suave })}>{estudio.aclaracion}</div>
          )}
        </div>
      )}
    </div>
  );
}
