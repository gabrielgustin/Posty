import { disenoDeCodigo } from "@/components/piezas/fondo";
import { VERTICAL } from "@/components/piezas/vertical";
import { descargar } from "@/lib/descarga";
import { CUADROS_POR_SEGUNDO, centroDe, estadoDeCapa } from "@/lib/fondos/movimiento";
import { movimientoDeFondo, svgDeFondo } from "@/lib/fondos/registro";
import type { Movimiento } from "@/lib/fondos/tipos";
import type { Estudio, Pieza } from "@/lib/tipos";
import { imagenesDe, nombreBase } from "./index";
import { elegirFormatoVideo } from "./video-formato";

// Video animado gratis: el fondo de código en movimiento más los textos de la pieza, dibujados cuadro a
// cuadro en un lienzo y grabados en el navegador. Dura un bucle del fondo (6 a 8 s) y no usa servicios pagos.

const BITS_POR_SEGUNDO = 6_000_000;

export interface DatosAnimables {
  movimiento: Movimiento;
  svg: string;
  oscurecer: number;
}

// Datos del fondo animado de una historia o un reel, o null si la pieza no tiene uno (otro formato, foto
// propia, fondo clásico o un fondo de código sin movimiento).
export function animableDe(estudio: Estudio, pieza: Pieza): DatosAnimables | null {
  if (pieza.formato !== "historia" && pieza.formato !== "reel") return null;
  const diseno = disenoDeCodigo(pieza.contenido);
  if (!diseno) return null;
  const movimiento = movimientoDeFondo(diseno.fondo, estudio, VERTICAL);
  const svg = svgDeFondo(diseno.fondo, estudio, VERTICAL, "v");
  if (!movimiento || !svg) return null;
  return { movimiento, svg, oscurecer: diseno.oscurecer };
}

export function extensionDeVideo() {
  if (typeof MediaRecorder === "undefined") return null;
  return elegirFormatoVideo((f) => MediaRecorder.isTypeSupported(f))?.extension ?? null;
}

const cancelado = () => new DOMException("Cancelado", "AbortError");

async function aLienzo(svg: string): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const imagen = new Image();
    imagen.src = url;
    await imagen.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = VERTICAL.ancho;
    lienzo.height = VERTICAL.alto;
    lienzo.getContext("2d")!.drawImage(imagen, 0, 0, VERTICAL.ancho, VERTICAL.alto);
    return lienzo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Separa el SVG del fondo en el fondo quieto y una imagen por cada capa móvil, para mover cada una en el
// lienzo sin volver a dibujar el SVG en cada cuadro.
async function capasRasterizadas(svg: string, nombres: string[]) {
  const documento = new DOMParser().parseFromString(svg, "image/svg+xml");
  const raiz = documento.documentElement;
  if (raiz.querySelector("parsererror")) throw new Error("No se pudo preparar el fondo animado.");
  const hijos = [...raiz.children];
  const esCapa = (n: Element) => n.hasAttribute("data-capa");
  const armar = (conservar: (n: Element) => boolean) => {
    const copia = raiz.cloneNode(true) as Element;
    [...copia.children].forEach((n) => !conservar(n) && n.remove());
    return new XMLSerializer().serializeToString(copia);
  };
  const quieto = await aLienzo(armar((n) => !esCapa(n)));
  const capas = new Map<string, HTMLCanvasElement>();
  for (const nombre of nombres) {
    if (!hijos.some((n) => n.getAttribute("data-capa") === nombre)) continue;
    capas.set(nombre, await aLienzo(armar((n) => n.tagName === "defs" || n.getAttribute("data-capa") === nombre)));
  }
  return { quieto, capas };
}

export async function videoAnimadoDe(
  estudio: Estudio,
  pieza: Pieza,
  opciones: { alAvanzar?: (porcentaje: number) => void; senal?: AbortSignal } = {},
): Promise<{ blob: Blob; nombre: string }> {
  const { alAvanzar, senal } = opciones;
  const datos = animableDe(estudio, pieza);
  if (!datos) throw new Error("Esta pieza no tiene un fondo animado.");
  const formato = typeof MediaRecorder === "undefined" ? null : elegirFormatoVideo((f) => MediaRecorder.isTypeSupported(f));
  if (!formato) throw new Error("Este navegador no puede grabar video. Descargá la imagen fija.");
  if (senal?.aborted) throw cancelado();

  // Los textos, con la misma plantilla y tipografías que la imagen estática, sobre transparente.
  const [texto] = await imagenesDe(estudio, pieza, [0], { soloTexto: true });
  const textos = await createImageBitmap(texto.blob);
  const { quieto, capas } = await capasRasterizadas(datos.svg, datos.movimiento.capas.map((c) => c.capa));
  if (senal?.aborted) throw cancelado();

  const lienzo = document.createElement("canvas");
  lienzo.width = VERTICAL.ancho;
  lienzo.height = VERTICAL.alto;
  const ctx = lienzo.getContext("2d", { alpha: false })!;
  const centro = centroDe(VERTICAL.ancho, VERTICAL.alto);
  const { movimiento, oscurecer } = datos;

  function cuadro(fase: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(quieto, 0, 0);
    for (const c of movimiento.capas) {
      const imagen = capas.get(c.capa);
      if (!imagen) continue;
      const { matriz, opacidad } = estadoDeCapa(c, fase, centro);
      ctx.setTransform(...matriz);
      ctx.globalAlpha = opacidad;
      ctx.drawImage(imagen, 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (oscurecer > 0) {
      ctx.fillStyle = `rgba(0,0,0,${oscurecer})`;
      ctx.fillRect(0, 0, VERTICAL.ancho, VERTICAL.alto);
    }
    ctx.drawImage(textos, 0, 0);
  }

  const grabadora = new MediaRecorder(lienzo.captureStream(CUADROS_POR_SEGUNDO), {
    mimeType: formato.mime,
    videoBitsPerSecond: BITS_POR_SEGUNDO,
  });
  const partes: Blob[] = [];
  grabadora.ondataavailable = (e) => e.data.size > 0 && partes.push(e.data);
  const terminado = new Promise<void>((listo) => (grabadora.onstop = () => listo()));

  const total = movimiento.duracion * 1000;
  let anulado = false;
  cuadro(0);
  grabadora.start(1000);
  const inicio = performance.now();
  try {
    await new Promise<void>((listo) => {
      function paso() {
        if (senal?.aborted) {
          anulado = true;
          return listo();
        }
        const t = performance.now() - inicio;
        if (t >= total) return listo();
        cuadro(t / total);
        alAvanzar?.(Math.round((t / total) * 100));
        setTimeout(paso, 1000 / CUADROS_POR_SEGUNDO);
      }
      paso();
    });
  } finally {
    if (grabadora.state !== "inactive") grabadora.stop();
    await terminado;
    textos.close();
  }
  if (anulado) throw cancelado();
  alAvanzar?.(100);
  return { blob: new Blob(partes, { type: formato.tipo }), nombre: `${nombreBase(estudio, pieza)}-animado.${formato.extension}` };
}

export async function descargarVideoAnimado(
  estudio: Estudio,
  pieza: Pieza,
  opciones?: { alAvanzar?: (porcentaje: number) => void; senal?: AbortSignal },
) {
  const video = await videoAnimadoDe(estudio, pieza, opciones);
  descargar(video.blob, video.nombre);
}
