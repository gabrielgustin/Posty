"use client";

import { fuentes, paleta, variantePorId } from "@/lib/marca";
import type { Estudio, Pieza } from "@/lib/tipos";
import { FondoFoto, FuentesPropias, LogoEstudio, PlacaPropia, SOBRE_FOTO, Simbolo } from "./base";
import { ajusteLibre, margenesDeBloque } from "./libre";
import { alinear, AlinearLogo, Capa, conColores, estiloDe, FondoDeCodigo, LogoSuelto, TituloResaltado } from "./fondo";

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
  const placa = pieza.contenido.placas?.[0];
  if (placa)
    return (
      <div ref={refNodo}>
        <PlacaPropia src={placa} ancho={POST.ancho} alto={POST.alto} />
      </div>
    );
  // Con diseño, manda el diseño: fondo, variante, colores, tamaños y, en la portada, visibilidad y alineación.
  const e = estiloDe(pieza.contenido);
  const codigo = e.codigo;
  const foto = pieza.contenido.imagen;
  const variante = codigo?.fondo.variante ?? e.variante ?? variantePorId(pieza.id);
  const colorFondo = codigo?.fondo.color ?? e.color;
  const p = conColores(foto && !codigo ? { ...paleta(estudio, variante, colorFondo), ...SOBRE_FOTO } : paleta(estudio, variante, colorFondo), e.colores);
  const f = fuentes(estudio);
  const { titulo, bajada, puntos, cierre } = pieza.contenido;
  const libre = ajusteLibre(pieza.contenido);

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
      <FuentesPropias estudio={estudio} />
      {codigo ? (
        <FondoDeCodigo estudio={estudio} fondo={codigo.fondo} oscurecer={codigo.oscurecer} lienzo={POST} />
      ) : foto ? (
        <FondoFoto src={foto} />
      ) : (
        <div style={{ position: "absolute", right: -150, bottom: -150, opacity: 0.1 }}>
          <Simbolo estudio={estudio} alto={620} color={p.texto} acento={p.acento} />
        </div>
      )}
      <Capa opacidad={e.oscurecer} />

      {e.ver("logo") && !e.logoLibre && (
        <AlinearLogo alineacion={e.alineacion("logo")}>
          <LogoEstudio estudio={estudio} alto={64 * e.tam("logo")} color={p.texto} sobre={p.fondo} />
        </AlinearLogo>
      )}
      {e.ver("logo") && e.logoLibre && (
        <LogoSuelto x={e.logoLibre.x} y={e.logoLibre.y} margenes={{ izq: 88, der: 88, arr: 88, abj: 88 }}>
          <LogoEstudio estudio={estudio} alto={64 * e.tam("logo")} color={p.texto} sobre={p.fondo} />
        </LogoSuelto>
      )}

      <div style={{ position: "relative", ...margenesDeBloque(libre.zona, { marginTop: "auto" }, 56) }}>
        {e.ver("area") && (
          <div
            style={{
              fontSize: 26 * e.tam("area"),
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: p.acento,
              ...alinear(e.alineacion("area")),
            }}
          >
            {pieza.area}
          </div>
        )}
        {e.ver("titulo") && (
          <div
            style={{
              marginTop: 28,
              fontFamily: f.titulo,
              fontSize: tamanioTitulo(titulo, 92 * e.tam("titulo")),
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: "-0.02em",
              textWrap: "balance",
              ...alinear(e.alineacion("titulo")),
            }}
          >
            <TituloResaltado titulo={titulo} resaltado={pieza.contenido.resaltado} colores={p} />
          </div>
        )}
        {e.ver("bajada") && (
          <div style={{ marginTop: 28, fontSize: 38 * e.tam("bajada"), lineHeight: 1.3, color: p.suave, ...alinear(e.alineacion("bajada")) }}>
            {bajada}
          </div>
        )}

        {e.ver("puntos") && puntos.length > 0 && (
          <div style={{ marginTop: 56, display: "flex", flexDirection: "column", gap: 22 }}>
            {puntos.slice(0, 4).map((punto, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 24,
                  ...(e.alineacion("puntos") === "izquierda" ? {} : { justifyContent: e.alineacion("puntos") === "centro" ? "center" : "flex-end" }),
                }}
              >
                <span style={{ fontSize: 30 * e.tam("puntos"), fontWeight: 700, color: p.acento, minWidth: 40 }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ fontSize: 36 * e.tam("puntos"), fontWeight: 500, lineHeight: 1.25 }}>{punto.titulo}</span>
              </div>
            ))}
          </div>
        )}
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
        <span style={{ lineHeight: 1.3, ...(e.tam("cierre") === 1 ? {} : { fontSize: 26 * e.tam("cierre") }) }}>
          {e.ver("cierre") ? cierre : null}
        </span>
        {libre.usuario && <span style={{ fontWeight: 600, color: p.texto, whiteSpace: "nowrap" }}>@{estudio.usuario}</span>}
      </div>
    </div>
  );
}
