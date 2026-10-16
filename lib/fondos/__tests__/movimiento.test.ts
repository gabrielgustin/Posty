import { describe, expect, it } from "vitest";
import { MINIMO } from "@/lib/diseno/contraste";
import { paleta } from "@/lib/marca";
import { elegirFormatoVideo, FORMATOS_VIDEO } from "@/lib/exportar/video-formato";
import { peorContraste, rangoDeLuz, zonaDeTexto } from "../contraste";
import { disenoConFondo, FACTOR_MEDICION } from "../diseno";
import {
  CUADROS_POR_SEGUNDO,
  DURACION_MAXIMA,
  DURACION_MINIMA,
  centroDe,
  cuadrosDe,
  desplazamientoMaximo,
  estadoDeCapa,
  matrizASvg,
} from "../movimiento";
import { FONDOS, LIENZOS, movimientoDeFondo, paramsPorDefecto, svgDeFondo } from "../registro";
import { CATEGORIAS } from "../tipos";
import { MARCAS, rasterizar } from "./paletas";

const animables = FONDOS.filter((f) => f.movimiento);
const lienzo = LIENZOS.vertical;
const fondoDe = (id: string, variante: "primario" | "fondo" = "primario") => {
  const def = FONDOS.find((f) => f.id === id)!;
  return { tipo: "codigo" as const, id, variante, params: paramsPorDefecto(def) };
};
const IDENTIDAD = [1, 0, 0, 1, 0, 0];

describe("fondos animados", () => {
  it("hay al menos 12, de todas las categorías", () => {
    expect(animables.length).toBeGreaterThanOrEqual(12);
    for (const categoria of Object.keys(CATEGORIAS)) expect(animables.some((f) => f.categoria === categoria), categoria).toBe(true);
  });

  it("cada uno dura entre 6 y 8 segundos y mueve capas que existen una sola vez en el SVG", () => {
    for (const def of animables)
      for (const marca of MARCAS) {
        const fondo = fondoDe(def.id);
        const mov = movimientoDeFondo(fondo, marca, lienzo)!;
        expect(mov.duracion, def.id).toBeGreaterThanOrEqual(DURACION_MINIMA);
        expect(mov.duracion, def.id).toBeLessThanOrEqual(DURACION_MAXIMA);
        expect(mov.capas.length, def.id).toBeGreaterThan(0);
        const svg = svgDeFondo(fondo, marca, lienzo, "t")!;
        for (const c of mov.capas) expect(svg.split(`data-capa="${c.capa}"`).length - 1, `${def.id}.${c.capa}`).toBe(1);
        // Todas las capas marcadas en el SVG tienen movimiento, y van después de lo quieto.
        const marcadas = [...svg.matchAll(/data-capa="([^"]+)"/g)].map((m) => m[1]);
        expect(marcadas.sort(), def.id).toEqual(mov.capas.map((c) => c.capa).sort());
        const primera = svg.indexOf("<g data-capa=");
        const quietoDespues = svg.slice(primera).replace(/<g data-capa="[^"]+">[\s\S]*?<\/g>/g, "");
        expect(quietoDespues.replace(/<\/svg>|<\/g>/g, ""), def.id).toBe("");
      }
  });

  it("el bucle cierra: el primer y el último cuadro son iguales, y el primero es el fondo quieto", () => {
    for (const def of animables) {
      const mov = movimientoDeFondo(fondoDe(def.id), MARCAS[0], lienzo)!;
      for (const c of mov.capas) {
        const inicio = estadoDeCapa(c, 0, centroDe(lienzo.ancho, lienzo.alto));
        const fin = estadoDeCapa(c, 1, centroDe(lienzo.ancho, lienzo.alto));
        inicio.matriz.forEach((v, i) => expect(fin.matriz[i], `${def.id}.${c.capa}`).toBeCloseTo(v, 9));
        expect(fin.opacidad).toBeCloseTo(inicio.opacidad, 9);
        inicio.matriz.forEach((v, i) => expect(v, `${def.id}.${c.capa}`).toBeCloseTo(IDENTIDAD[i], 9));
        expect(inicio.opacidad).toBe(1);
      }
    }
  });

  it("la grabación cubre un bucle exacto a 30 cuadros por segundo", () => {
    for (const def of animables) {
      const mov = movimientoDeFondo(fondoDe(def.id), MARCAS[0], lienzo)!;
      expect(cuadrosDe(mov)).toBe(mov.duracion * CUADROS_POR_SEGUNDO);
    }
  });

  it("el movimiento es sutil: amplitudes chicas, sin saltos de un cuadro al siguiente", () => {
    for (const def of animables) {
      const mov = movimientoDeFondo(fondoDe(def.id), MARCAS[0], lienzo)!;
      for (const c of mov.capas) {
        const etiqueta = `${def.id}.${c.capa}`;
        expect(Math.abs(c.dx ?? 0), etiqueta).toBeLessThanOrEqual(60);
        expect(Math.abs(c.dy ?? 0), etiqueta).toBeLessThanOrEqual(80);
        expect(Math.abs(c.giro ?? 0), etiqueta).toBeLessThanOrEqual(4);
        expect(c.escala ?? 0, etiqueta).toBeLessThanOrEqual(0.08);
        expect(c.opacidad ?? 0, etiqueta).toBeLessThanOrEqual(0.4);
        // Velocidad máxima: nada de más de 8 px de lo que se corre un punto entre dos cuadros (los dibujos
        // de líneas finas; las luces suaves no cuentan porque no tienen bordes que se vean correr).
        const centro = centroDe(lienzo.ancho, lienzo.alto);
        const total = cuadrosDe(mov);
        let paso = 0;
        for (let k = 0; k < total; k++) {
          const a = estadoDeCapa(c, k / total, centro).matriz;
          const b = estadoDeCapa(c, (k + 1) / total, centro).matriz;
          paso = Math.max(paso, Math.hypot(a[4] - b[4], a[5] - b[5]));
        }
        expect(paso, etiqueta).toBeLessThan(8);
        expect(desplazamientoMaximo(c, lienzo.ancho, lienzo.alto), etiqueta).toBeLessThan(400);
      }
    }
  });

  it("la matriz sale como matrix(...) de SVG", () => {
    expect(matrizASvg([1, 0, 0, 1, 12.123456, -3])).toBe("matrix(1 0 0 1 12.1235 -3)");
  });

  it("el texto sigue legible en todo el bucle (se mide el fondo en varios momentos)", () => {
    const fases = [0.125, 0.25, 0.5, 0.75, 0.875];
    const contenido = { titulo: "Título", bajada: "Bajada", puntos: [], cierre: "Cierre", texto: "", hashtags: [] };
    for (const def of animables)
      for (const marca of MARCAS) {
        const fondo = fondoDe(def.id, "primario");
        const svg = svgDeFondo(fondo, marca, lienzo, "t")!;
        const mov = movimientoDeFondo(fondo, marca, lienzo)!;
        const estatico = rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION));
        const d = disenoConFondo({ id: "x", formato: "historia", contenido }, marca, fondo, estatico);
        const p = paleta(marca, "primario");
        for (const fase of fases) {
          let posado = svg;
          for (const c of mov.capas) {
            const e = estadoDeCapa(c, fase, centroDe(lienzo.ancho, lienzo.alto));
            posado = posado.replace(`<g data-capa="${c.capa}">`, `<g transform="${matrizASvg(e.matriz)}" opacity="${e.opacidad}">`);
          }
          const sombra = d.oscurecer > 0 ? posado.replace("</svg>", `<rect width="100%" height="100%" fill="#000" fill-opacity="${d.oscurecer}"/></svg>`) : posado;
          const px = rasterizar(sombra, Math.round(lienzo.ancho * FACTOR_MEDICION));
          const rango = rangoDeLuz(px.datos, px.ancho, px.alto, zonaDeTexto("historia"));
          const etiqueta = `${def.id} ${marca.id} fase ${fase}`;
          // Margen chico: el contraste se mide sobre el cuadro quieto y el movimiento apenas lo corre.
          expect(peorContraste(d.colores.texto ?? p.texto, rango), etiqueta).toBeGreaterThanOrEqual(MINIMO.normal - 0.3);
          expect(peorContraste(d.colores.acento ?? p.acento, rango), etiqueta).toBeGreaterThanOrEqual(MINIMO.grande - 0.2);
        }
      }
  });
});

describe("formato del video", () => {
  it("prefiere MP4 (H.264) si el navegador lo graba", () => {
    const f = elegirFormatoVideo(() => true)!;
    expect(f.extension).toBe("mp4");
    expect(f.tipo).toBe("video/mp4");
    expect(f.mime).toBe(FORMATOS_VIDEO[0]);
  });

  it("si MP4 no está, usa WebM", () => {
    const f = elegirFormatoVideo((m) => m.startsWith("video/webm"))!;
    expect(f.extension).toBe("webm");
    expect(f.tipo).toBe("video/webm");
    expect(f.mime).toBe("video/webm;codecs=vp9");
    expect(elegirFormatoVideo((m) => m === "video/webm")!.mime).toBe("video/webm");
  });

  it("acepta un MP4 sin códec declarado", () => {
    expect(elegirFormatoVideo((m) => m === "video/mp4")!.extension).toBe("mp4");
  });

  it("sin soporte devuelve null, y un error del navegador cuenta como que no", () => {
    expect(elegirFormatoVideo(() => false)).toBeNull();
    expect(
      elegirFormatoVideo(() => {
        throw new Error("no");
      }),
    ).toBeNull();
  });
});
