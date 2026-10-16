// Elección del formato de grabación del video. MP4 (H.264) primero, porque es el que Instagram y el
// celular aceptan sin vueltas; si el navegador no lo graba, WebM.
export const FORMATOS_VIDEO = [
  "video/mp4;codecs=avc1.640028",
  "video/mp4;codecs=avc1.42E01E",
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
] as const;

export interface FormatoVideo {
  mime: string;
  // Tipo sin parámetros, para el Blob.
  tipo: "video/mp4" | "video/webm";
  extension: "mp4" | "webm";
}

// `soporta` es MediaRecorder.isTypeSupported; se pasa de afuera para poder probarlo sin navegador.
export function elegirFormatoVideo(soporta: (mime: string) => boolean): FormatoVideo | null {
  const mime = FORMATOS_VIDEO.find((m) => {
    try {
      return soporta(m);
    } catch {
      return false;
    }
  });
  if (!mime) return null;
  const mp4 = mime.startsWith("video/mp4");
  return { mime, tipo: mp4 ? "video/mp4" : "video/webm", extension: mp4 ? "mp4" : "webm" };
}
