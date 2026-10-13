"use client";

import { getFontEmbedCSS, toBlob } from "html-to-image";
import JSZip from "jszip";
import { createRoot } from "react-dom/client";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { fechaLarga } from "@/lib/fechas";
import { DURACION, escenasDe, guionDe, laminasDe } from "@/lib/piezas";
import { normalizar } from "@/lib/texto";
import { FORMATOS, type Estudio, type Pieza } from "@/lib/tipos";

export interface Imagen {
  nombre: string;
  blob: Blob;
}

const esVertical = (pieza: Pieza) => pieza.formato === "historia" || pieza.formato === "reel";

export function nombreBase(estudio: Estudio, pieza: Pieza) {
  const tema = normalizar(pieza.tema).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return `${estudio.slug}-${pieza.fecha}-${pieza.formato}-${tema}`;
}

// Las tipografías se incrustan en cada imagen. Se calculan una vez por tipografía.
const fuentes = new Map<string, Promise<string>>();

// Dibuja las plantillas a tamaño real fuera de la pantalla y las convierte en PNG.
// `indices` permite pedir solo algunas láminas o escenas.
export async function imagenesDe(estudio: Estudio, pieza: Pieza, indices?: number[]): Promise<Imagen[]> {
  const vertical = esVertical(pieza);
  const medida = vertical ? VERTICAL : POST;
  const escenas = vertical ? escenasDe(pieza) : [];
  const total = vertical ? escenas.length : pieza.formato === "carrusel" ? laminasDe(pieza) : 1;
  const pedidos = indices ?? Array.from({ length: total }, (_, i) => i);

  const taller = document.createElement("div");
  taller.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none;";
  document.body.appendChild(taller);
  const raiz = createRoot(taller);

  try {
    raiz.render(
      <>
        {pedidos.map((i) => (
          <div key={i} data-lamina={i} style={{ width: medida.ancho, height: medida.alto }}>
            {vertical ? (
              <EscenaVertical estudio={estudio} pieza={pieza} escena={escenas[i]} />
            ) : pieza.formato === "carrusel" ? (
              <LaminaCarrusel estudio={estudio} pieza={pieza} indice={i} />
            ) : (
              <PlantillaPost estudio={estudio} pieza={pieza} />
            )}
          </div>
        ))}
      </>,
    );
    await document.fonts.ready;
    await new Promise((listo) => requestAnimationFrame(() => setTimeout(listo, 60)));

    const nodos = [...taller.querySelectorAll<HTMLElement>("[data-lamina]")];
    if (!fuentes.has(estudio.tipografia)) fuentes.set(estudio.tipografia, getFontEmbedCSS(nodos[0]));
    const fontEmbedCSS = await fuentes.get(estudio.tipografia)!;

    const base = nombreBase(estudio, pieza);
    const imagenes: Imagen[] = [];
    for (const nodo of nodos) {
      const blob = await toBlob(nodo, { pixelRatio: 1, width: medida.ancho, height: medida.alto, fontEmbedCSS });
      if (!blob) throw new Error("No se pudo crear la imagen.");
      const numero = String(Number(nodo.dataset.lamina) + 1).padStart(2, "0");
      imagenes.push({ nombre: total > 1 ? `${base}-${numero}.png` : `${base}.png`, blob });
    }
    return imagenes;
  } finally {
    raiz.unmount();
    taller.remove();
  }
}

export function textoDe(estudio: Estudio, pieza: Pieza) {
  const partes = [
    `${FORMATOS[pieza.formato]} · ${pieza.tema}`,
    `Publicar: ${fechaLarga(pieza.fecha)}, ${pieza.hora} h · @${estudio.usuario}`,
    "",
    "TEXTO",
    pieza.contenido.texto,
    "",
    "HASHTAGS",
    pieza.contenido.hashtags.join(" "),
  ];
  if (esVertical(pieza)) partes.push("", "GUION", ...guionDe(pieza));
  return partes.join("\n");
}

export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Paquete de una pieza: todas sus imágenes más un archivo con texto, hashtags y guion.
export async function paqueteDe(estudio: Estudio, pieza: Pieza, carpeta?: JSZip) {
  const zip = carpeta ?? new JSZip();
  for (const imagen of await imagenesDe(estudio, pieza)) zip.file(imagen.nombre, imagen.blob);
  zip.file("texto.txt", textoDe(estudio, pieza));
  return zip;
}

export async function descargarPaquete(estudio: Estudio, pieza: Pieza) {
  const zip = await paqueteDe(estudio, pieza);
  descargar(await zip.generateAsync({ type: "blob" }), `${nombreBase(estudio, pieza)}.zip`);
}

// Un ZIP con una carpeta por pieza y un resumen del calendario.
export async function descargarTodo(estudio: Estudio, piezas: Pieza[], alAvanzar?: (hechas: number) => void) {
  const zip = new JSZip();
  let hechas = 0;
  for (const pieza of piezas) {
    await paqueteDe(estudio, pieza, zip.folder(nombreBase(estudio, pieza))!);
    alAvanzar?.(++hechas);
  }
  zip.file("calendario.txt", piezas.map((p) => textoDe(estudio, p)).join("\n\n────────────\n\n"));
  descargar(await zip.generateAsync({ type: "blob" }), `${estudio.slug}-entrega.zip`);
}

const FORMATOS_VIDEO = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export function puedeGrabarVideo() {
  return typeof MediaRecorder !== "undefined" && FORMATOS_VIDEO.some((f) => MediaRecorder.isTypeSupported(f));
}

// Arma un video con las escenas de la pieza: cada una entra con un fundido y un
// acercamiento lento. Se graba en tiempo real dentro del navegador, así que
// tarda lo mismo que dura el video. Sale en MP4 si el navegador lo permite.
export async function descargarVideo(estudio: Estudio, pieza: Pieza, alAvanzar?: (porcentaje: number) => void) {
  const formato = FORMATOS_VIDEO.find((f) => MediaRecorder.isTypeSupported(f));
  if (!formato) throw new Error("Este navegador no puede grabar video. Descargá las imágenes y el guion.");

  const imagenes = await imagenesDe(estudio, pieza);
  const cuadros = await Promise.all(imagenes.map((i) => createImageBitmap(i.blob)));
  const ancho = 720;
  const alto = 1280;
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d")!;

  const porEscena = DURACION[pieza.formato === "historia" ? "historia" : "reel"];
  const total = porEscena * cuadros.length;
  const fundido = 450;

  function dibujar(cuadro: ImageBitmap, avance: number, opacidad: number) {
    const zoom = 1 + 0.045 * avance;
    ctx.globalAlpha = opacidad;
    ctx.drawImage(cuadro, (ancho - ancho * zoom) / 2, (alto - alto * zoom) / 2, ancho * zoom, alto * zoom);
  }

  const grabadora = new MediaRecorder(lienzo.captureStream(30), { mimeType: formato, videoBitsPerSecond: 3_500_000 });
  const partes: Blob[] = [];
  grabadora.ondataavailable = (e) => e.data.size > 0 && partes.push(e.data);
  const terminado = new Promise<void>((listo) => (grabadora.onstop = () => listo()));

  dibujar(cuadros[0], 0, 1);
  grabadora.start();
  const inicio = performance.now();
  await new Promise<void>((listo) => {
    function paso() {
      const t = performance.now() - inicio;
      if (t >= total) return listo();
      const i = Math.min(cuadros.length - 1, Math.floor(t / porEscena));
      const enEscena = t - i * porEscena;
      if (i > 0 && enEscena < fundido) dibujar(cuadros[i - 1], 1, 1);
      dibujar(cuadros[i], enEscena / porEscena, i > 0 ? Math.min(1, enEscena / fundido) : 1);
      alAvanzar?.(Math.round((t / total) * 100));
      setTimeout(paso, 1000 / 30);
    }
    paso();
  });
  grabadora.stop();
  await terminado;
  cuadros.forEach((c) => c.close());

  const extension = formato.startsWith("video/mp4") ? "mp4" : "webm";
  descargar(new Blob(partes, { type: formato.split(";")[0] }), `${nombreBase(estudio, pieza)}.${extension}`);
}

export async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    // Navegadores sin permiso de portapapeles: se copia desde un campo oculto.
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.style.cssText = "position:fixed;opacity:0;";
    document.body.appendChild(campo);
    campo.select();
    document.execCommand("copy");
    campo.remove();
  }
}
