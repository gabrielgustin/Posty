"use client";

import { getFontEmbedCSS, toBlob } from "html-to-image";
import JSZip from "jszip";
import { createRoot } from "react-dom/client";
import { LaminaCarrusel } from "@/components/piezas/carrusel";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { fechaLarga } from "@/lib/fechas";
import { descargar } from "@/lib/descarga";
import { DURACION, escenasDe, guionDe, laminasDe } from "@/lib/piezas";
import { normalizar } from "@/lib/texto";
import { elegirFormatoVideo } from "./video-formato";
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
// `sobreVideo` dibuja las escenas del reel sin fondo y con texto claro, para ponerlas sobre un clip.
// `soloTexto` dibuja la escena tal cual pero con el fondo de código y el color de base transparentes: el PNG
// trae solo los textos y el logo, para superponerlos a un fondo animado (video animado gratis).
export async function imagenesDe(
  estudio: Estudio,
  pieza: Pieza,
  indices?: number[],
  opciones: { sobreVideo?: boolean; soloTexto?: boolean } = {},
): Promise<Imagen[]> {
  const placas = pieza.contenido.placas;
  if (placas?.length) return placasDe(estudio, pieza, placas, indices);
  const vertical = esVertical(pieza);
  const medida = vertical ? VERTICAL : POST;
  const escenas = vertical ? escenasDe(pieza) : [];
  const total = vertical ? escenas.length : pieza.formato === "carrusel" ? laminasDe(pieza) : 1;
  const pedidos = indices ?? Array.from({ length: total }, (_, i) => i);

  const taller = document.createElement("div");
  taller.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none;";
  // Las imágenes siempre salen con el fondo animado en reposo.
  taller.dataset.sinMovimiento = "";
  document.body.appendChild(taller);
  const raiz = createRoot(taller);

  try {
    raiz.render(
      <>
        {pedidos.map((i) => (
          <div key={i} data-lamina={i} style={{ width: medida.ancho, height: medida.alto }}>
            {vertical ? (
              <EscenaVertical estudio={estudio} pieza={pieza} escena={escenas[i]} sobreVideo={opciones.sobreVideo} />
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
    // Se espera a que React termine de dibujar. En una pestaña en segundo plano el navegador
    // no llama a requestAnimationFrame, así que un temporizador evita que la descarga quede colgada.
    await new Promise<void>((listo) => {
      requestAnimationFrame(() => setTimeout(listo, 60));
      setTimeout(listo, 400);
    });

    const nodos = [...taller.querySelectorAll<HTMLElement>("[data-lamina]")];
    if (opciones.soloTexto) {
      for (const nodo of nodos) {
        nodo.querySelectorAll<HTMLElement>("[data-fondo-codigo]").forEach((f) => (f.style.display = "none"));
        if (nodo.firstElementChild instanceof HTMLElement) nodo.firstElementChild.style.background = "transparent";
      }
    }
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

// Placas ya diseñadas: se bajan los archivos originales, sin volver a dibujarlos.
async function placasDe(estudio: Estudio, pieza: Pieza, placas: string[], indices?: number[]): Promise<Imagen[]> {
  const base = nombreBase(estudio, pieza);
  const pedidos = indices ?? placas.map((_, i) => i);
  return Promise.all(
    pedidos.map(async (i) => {
      const r = await fetch(placas[i]);
      if (!r.ok) throw new Error("No se pudo bajar una de las placas.");
      const extension = placas[i].split("?")[0].split(".").pop() || "png";
      const numero = String(i + 1).padStart(2, "0");
      return { nombre: placas.length > 1 ? `${base}-${numero}.${extension}` : `${base}.${extension}`, blob: await r.blob() };
    }),
  );
}

// El fondo de la marca de un reel, sin texto, como imagen lista para animar: su color primario con formas
// suaves en los otros colores. Se dibuja en el navegador y no cuesta nada; sirve cuando la pieza no lleva
// una foto propia.
export function fondoDeMarca(estudio: Estudio): string {
  const ancho = 720;
  const alto = 1280;
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d")!;
  const { primario, secundario, acento, fondo } = estudio.colores;
  const circulo = (x: number, y: number, radio: number, color: string, opacidad: number) => {
    ctx.globalAlpha = opacidad;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radio, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = primario;
  ctx.fillRect(0, 0, ancho, alto);
  circulo(ancho * 0.85, alto * 0.18, 380, secundario, 0.5);
  circulo(ancho * 0.88, alto * 0.2, 230, fondo, 0.14);
  circulo(ancho * 0.1, alto * 0.88, 430, "#000000", 0.28);
  circulo(ancho * 0.72, alto * 0.62, 90, acento, 0.55);
  circulo(ancho * 0.2, alto * 0.35, 26, fondo, 0.4);
  ctx.globalAlpha = 1;
  return lienzo.toDataURL("image/jpeg", 0.85);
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

export { descargar };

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

// Carga el clip animado del fondo y lo deja reproduciéndose en bucle, sin sonido, para dibujarlo cuadro a cuadro.
// crossOrigin: hace falta para poder grabar el lienzo con un video de otra dirección.
async function abrirClip(url: string): Promise<HTMLVideoElement> {
  const clip = document.createElement("video");
  clip.crossOrigin = "anonymous";
  clip.muted = true;
  clip.loop = true;
  clip.playsInline = true;
  clip.preload = "auto";
  clip.src = url;
  await new Promise<void>((listo, fallo) => {
    clip.onloadeddata = () => listo();
    clip.onerror = () => fallo(new Error("No se pudo cargar el fondo animado."));
    setTimeout(() => fallo(new Error("El fondo animado tardó demasiado en cargar.")), 20_000);
  });
  await clip.play();
  return clip;
}

export function puedeGrabarVideo() {
  return typeof MediaRecorder !== "undefined" && elegirFormatoVideo((f) => MediaRecorder.isTypeSupported(f)) !== null;
}

export { animableDe, descargarVideoAnimado, extensionDeVideo, videoAnimadoDe } from "./video-animado";

// Arma un video con las escenas de la pieza: cada una entra con un fundido y un
// acercamiento lento. Se graba en tiempo real dentro del navegador, así que
// tarda lo mismo que dura el video. Sale en MP4 si el navegador lo permite.
export async function descargarVideo(estudio: Estudio, pieza: Pieza, alAvanzar?: (porcentaje: number) => void) {
  const video = await videoDe(estudio, pieza, alAvanzar);
  descargar(video.blob, video.nombre);
}

export async function videoDe(
  estudio: Estudio,
  pieza: Pieza,
  alAvanzar?: (porcentaje: number) => void,
): Promise<{ blob: Blob; nombre: string }> {
  // Video ya editado (p. ej. un reel con música): se baja el archivo original.
  if (pieza.contenido.videoListo) {
    const r = await fetch(pieza.contenido.videoListo);
    if (!r.ok) throw new Error("No se pudo bajar el video.");
    return { blob: await r.blob(), nombre: `${nombreBase(estudio, pieza)}.mp4` };
  }
  const elegido = typeof MediaRecorder === "undefined" ? null : elegirFormatoVideo((f) => MediaRecorder.isTypeSupported(f));
  const formato = elegido?.mime;
  if (!elegido || !formato) throw new Error("Este navegador no puede grabar video. Descargá las imágenes y el guion.");

  // Con un clip animado de fondo (plan Imparable), las escenas se dibujan sin fondo y van encima.
  const clip = pieza.formato === "reel" && pieza.contenido.video ? await abrirClip(pieza.contenido.video).catch(() => null) : null;
  const imagenes = await imagenesDe(estudio, pieza, undefined, { sobreVideo: Boolean(clip) });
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

  // El clip llena el cuadro (recortado al centro) con la misma sombra que las fotos, para que se lea el texto.
  function fondoDelClip() {
    if (!clip) return;
    ctx.globalAlpha = 1;
    const escala = Math.max(ancho / clip.videoWidth, alto / clip.videoHeight);
    const w = clip.videoWidth * escala;
    const h = clip.videoHeight * escala;
    ctx.drawImage(clip, (ancho - w) / 2, (alto - h) / 2, w, h);
    const sombra = ctx.createLinearGradient(0, 0, 0, alto);
    sombra.addColorStop(0, "rgba(0,0,0,0.38)");
    sombra.addColorStop(0.45, "rgba(0,0,0,0.5)");
    sombra.addColorStop(1, "rgba(0,0,0,0.82)");
    ctx.fillStyle = sombra;
    ctx.fillRect(0, 0, ancho, alto);
  }

  function dibujar(cuadro: ImageBitmap, avance: number, opacidad: number) {
    const zoom = clip ? 1 : 1 + 0.045 * avance;
    ctx.globalAlpha = opacidad;
    ctx.drawImage(cuadro, (ancho - ancho * zoom) / 2, (alto - alto * zoom) / 2, ancho * zoom, alto * zoom);
  }

  const grabadora = new MediaRecorder(lienzo.captureStream(30), { mimeType: formato, videoBitsPerSecond: 3_500_000 });
  const partes: Blob[] = [];
  grabadora.ondataavailable = (e) => e.data.size > 0 && partes.push(e.data);
  const terminado = new Promise<void>((listo) => (grabadora.onstop = () => listo()));

  fondoDelClip();
  dibujar(cuadros[0], 0, 1);
  grabadora.start();
  const inicio = performance.now();
  await new Promise<void>((listo) => {
    function paso() {
      const t = performance.now() - inicio;
      if (t >= total) return listo();
      const i = Math.min(cuadros.length - 1, Math.floor(t / porEscena));
      const enEscena = t - i * porEscena;
      fondoDelClip();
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
  if (clip) {
    clip.pause();
    clip.removeAttribute("src");
    clip.load();
  }

  return { blob: new Blob(partes, { type: elegido.tipo }), nombre: `${nombreBase(estudio, pieza)}.${elegido.extension}` };
}

// ── Compartir directo a Instagram (desde el celular) ─────────────────────────
// El menú de compartir del teléfono permite mandar los archivos a la app de Instagram. Instagram no
// deja precargar el texto: por eso se copia al portapapeles y se pega como descripción.
// El menú solo se abre con un toque reciente de la persona; como preparar el material puede tardar
// (sobre todo un video), se hace en dos pasos: preparar y, con un toque nuevo, compartir.
const ARCHIVO_DE_PRUEBA = () => new File([new Uint8Array(1)], "prueba.png", { type: "image/png" });

export function puedeCompartirArchivos() {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function" || typeof navigator.share !== "function") {
    return false;
  }
  try {
    return navigator.canShare({ files: [ARCHIVO_DE_PRUEBA()] });
  } catch {
    return false;
  }
}

// El texto tal como se pega en Instagram: la descripción y, abajo, los hashtags.
export const descripcionDe = (pieza: Pieza) => `${pieza.contenido.texto}\n\n${pieza.contenido.hashtags.join(" ")}`.trim();

// Arma los archivos para compartir: las imágenes (post y carrusel) o el video (historia y reel).
export async function prepararParaCompartir(
  estudio: Estudio,
  pieza: Pieza,
  alAvanzar?: (porcentaje: number) => void,
): Promise<File[]> {
  if (esVertical(pieza) && puedeGrabarVideo()) {
    const video = await videoDe(estudio, pieza, alAvanzar);
    return [new File([video.blob], video.nombre, { type: video.blob.type })];
  }
  const imagenes = await imagenesDe(estudio, pieza);
  return imagenes.map((i) => new File([i.blob], i.nombre, { type: "image/png" }));
}

// Abre el menú de compartir. Devuelve false si la persona lo cerró sin elegir nada.
export async function compartirArchivos(archivos: File[]): Promise<boolean> {
  try {
    await navigator.share({ files: archivos });
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return false;
    throw e;
  }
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
