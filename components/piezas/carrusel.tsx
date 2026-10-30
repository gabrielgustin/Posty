"use client";

import { fuentes, paleta } from "@/lib/marca";
import type { Estudio, Pieza } from "@/lib/tipos";
import { FondoFoto, FuentesPropias, LogoEstudio, PlacaPropia, SOBRE_FOTO, Simbolo } from "./base";
import { ajusteLibre, margenesDeBloque } from "./libre";
import { alinear, AlinearLogo, Capa, conColores, estiloDe, FondoDeCodigo, LogoSuelto, TituloResaltado, Vinietas } from "./fondo";
import { lineasDe } from "@/lib/resaltado";
import { POST, tamanioTitulo } from "./post";

// Una lámina del carrusel (1080 × 1350). La 0 es la portada, la última el cierre
// y las del medio desarrollan un punto cada una.
export function LaminaCarrusel({
  estudio,
  pieza,
  indice,
}: {
  estudio: Estudio;
  pieza: Pick<Pieza, "area" | "contenido">;
  indice: number;
}) {
  const placa = pieza.contenido.placas?.[indice];
  if (placa) return <PlacaPropia src={placa} ancho={POST.ancho} alto={POST.alto} />;
  const { titulo, bajada, puntos, cierre } = pieza.contenido;
  const total = puntos.length + 2;
  const esPortada = indice === 0;
  const esCierre = indice === total - 1;
  // Un fondo de código se repite en todas las láminas, con los colores ajustados a ese fondo. Con el fondo
  // clásico o la foto, el diseño (variante, colores y capa) cambia solo la portada; los tamaños, todas.
  const e = estiloDe(pieza.contenido);
  const libre = ajusteLibre(pieza.contenido);
  const codigo = e.codigo;
  // La foto propia va solo en la portada.
  const foto = esPortada ? pieza.contenido.imagen : undefined;
  const colores = codigo
    ? conColores(paleta(estudio, codigo.fondo.variante ?? "primario", codigo.fondo.color), codigo.colores)
    : paleta(estudio, esPortada ? (e.variante ?? "primario") : esCierre ? "primario" : "fondo", esPortada ? e.color : undefined);
  const p = codigo ? colores : esPortada ? conColores(foto ? { ...colores, ...SOBRE_FOTO } : colores, e.colores) : colores;
  const fondoCodigo = codigo && (
    <FondoDeCodigo estudio={estudio} fondo={codigo.fondo} oscurecer={codigo.oscurecer} lienzo={POST} />
  );
  const f = fuentes(estudio);
  const deslizar = { vos: "Deslizá", usted: "Deslice", tu: "Desliza" }[estudio.voz.trato];
  const base: React.CSSProperties = {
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
  };
  const pie = (
    <div
      style={{
        // Con la portada en posición libre, el pie no reparte el espacio sobrante con el bloque: si lo hiciera,
        // "abajo" quedaría a mitad de camino y "centro" más abajo que "abajo".
        marginTop: esPortada && libre.zona ? 0 : "auto",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: 26,
        color: p.suave,
        position: "relative",
      }}
    >
      <span style={{ fontWeight: 600, color: p.texto }}>{libre.usuario ? `@${estudio.usuario}` : ""}</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>
        {indice + 1} / {total}
      </span>
    </div>
  );

  if (esPortada) {
    return (
      <div style={base}>
        <FuentesPropias estudio={estudio} />
        {fondoCodigo ? (
          fondoCodigo
        ) : foto ? (
          <FondoFoto src={foto} />
        ) : (
          <div style={{ position: "absolute", right: -170, top: 260, opacity: 0.1 }}>
            <Simbolo estudio={estudio} alto={680} color={p.texto} acento={p.acento} />
          </div>
        )}
        {!codigo && <Capa opacidad={e.oscurecer} />}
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
        <div style={{ position: "relative", ...margenesDeBloque(libre.zona, { marginTop: "auto", marginBottom: 90 }, 60), ...alinear(e.alineacion("titulo")) }}>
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
                marginTop: 30,
                fontFamily: f.titulo,
                fontSize: tamanioTitulo(titulo, 108 * e.tam("titulo")),
                fontWeight: 700,
                lineHeight: 1.03,
                letterSpacing: "-0.02em",
                textWrap: "balance",
              }}
            >
              <TituloResaltado titulo={titulo} resaltado={pieza.contenido.resaltado} colores={p} />
            </div>
          )}
          {e.ver("bajada") && (
            <div style={{ marginTop: 32, fontSize: 42 * e.tam("bajada"), lineHeight: 1.3, color: p.suave, ...alinear(e.alineacion("bajada")) }}>
              {bajada}
            </div>
          )}
          <div
            style={{
              marginTop: 64,
              display: "inline-flex",
              alignItems: "center",
              gap: 18,
              fontSize: 30,
              fontWeight: 600,
              color: p.fondo,
              background: p.acento,
              padding: "18px 34px",
              borderRadius: 999,
            }}
          >
            {deslizar} <span style={{ fontSize: 34 }}>→</span>
          </div>
        </div>
        {pie}
      </div>
    );
  }

  if (esCierre) {
    return (
      <div style={base}>
        <FuentesPropias estudio={estudio} />
        {fondoCodigo}
        <LogoEstudio estudio={estudio} alto={64 * e.tam("logo")} color={p.texto} sobre={p.fondo} />
        <div style={{ marginTop: "auto", marginBottom: 90 }}>
          <div style={{ width: 96, height: 8, background: p.acento, borderRadius: 8 }} />
          <div style={{ marginTop: 44, fontFamily: f.titulo, fontSize: 76 * e.tam("cierre"), fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em", textWrap: "balance" }}>
            {cierre}
          </div>
          {estudio.aclaracion && <div style={{ marginTop: 44, fontSize: 30, lineHeight: 1.4, color: p.suave }}>{estudio.aclaracion}</div>}
        </div>
        {pie}
      </div>
    );
  }

  const punto = puntos[indice - 1];
  return (
    <div style={base}>
      <FuentesPropias estudio={estudio} />
      {fondoCodigo}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <LogoEstudio estudio={estudio} alto={52 * e.tam("logo")} color={p.texto} soloSimbolo={estudio.logo.tipo === "simbolo"} sobre={p.fondo} />
        <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: p.suave }}>
          {titulo.length > 34 ? pieza.area : titulo}
        </span>
      </div>
      <div style={{ marginTop: "auto", marginBottom: 100 }}>
        {punto.rotulo ? (
          <div style={{ fontSize: 34 * e.tam("puntos"), fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: p.suave }}>{punto.rotulo}</div>
        ) : (
          <div style={{ fontFamily: f.titulo, fontSize: 200 * e.tam("puntos"), fontWeight: 700, lineHeight: 0.9, color: p.acento, letterSpacing: "-0.04em" }}>
            {String(indice).padStart(2, "0")}
          </div>
        )}
        <div style={{ marginTop: 48, fontFamily: f.titulo, fontSize: 78 * e.tam("puntos"), fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.02em", textWrap: "balance" }}>
          {punto.titulo}
        </div>
        {punto.texto && lineasDe(punto.texto).length > 1 ? (
          <div style={{ marginTop: 34, fontSize: 46 * e.tam("puntos"), lineHeight: 1.3, color: p.texto }}>
            <Vinietas texto={punto.texto} acento={p.acento} tam={46 * e.tam("puntos")} />
          </div>
        ) : (
          punto.texto && <div style={{ marginTop: 34, fontSize: 42 * e.tam("puntos"), lineHeight: 1.35, color: p.suave, textWrap: "pretty" }}>{punto.texto}</div>
        )}
      </div>
      {pie}
    </div>
  );
}
