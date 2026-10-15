import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";
import { nuevoId } from "@/lib/texto";
import type { Foto } from "@/lib/tipos";

// Galería de fotos propias de la marca (plan Imparable). Con una cuenta real se guardan en el
// almacenamiento de Supabase (bucket "fotos", una carpeta por cuenta) y la cuenta solo guarda la
// dirección. En la demostración local se guardan achicadas dentro del navegador.
const BUCKET = "fotos";
const LADO_REAL = 1920; // alcanza para una historia de 1080 × 1920 sin pixelarse
const LADO_DEMO = 900;
export const MAX_ARCHIVO_MB = 15;

// Achica y recomprime la foto (JPEG): las del celular pesan varios MB y no hace falta ese tamaño.
function achicar(archivo: File, lado: number, calidad: number): Promise<Blob> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const imagen = new Image();
    imagen.onload = () => {
      URL.revokeObjectURL(url);
      const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      const ctx = lienzo.getContext("2d");
      if (!ctx) return rechazar(new Error("lienzo"));
      ctx.fillStyle = "#fff"; // PNG con transparencia: fondo blanco en vez de negro
      ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error("blob"))), "image/jpeg", calidad);
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error("imagen"));
    };
    imagen.src = url;
  });
}

const aDataUrl = (blob: Blob) =>
  new Promise<string>((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });

async function haySesion() {
  if (!hayBaseDeDatos) return false;
  const { data } = await supabase().auth.getSession();
  return Boolean(data.session);
}

// Imagen chica (1024 px, JPEG) para que la IA la mire como guía de una pieza. No se guarda en ningún lado.
export async function imagenParaGuia(archivo: File): Promise<string> {
  if (!archivo.type.startsWith("image/")) throw new Error("Elegí una imagen (JPG, PNG o WebP).");
  if (archivo.size > MAX_ARCHIVO_MB * 1024 * 1024) throw new Error(`La imagen pesa más de ${MAX_ARCHIVO_MB} MB.`);
  return aDataUrl(await achicar(archivo, 1024, 0.72));
}

export async function subirFoto(cuentaId: string, archivo: File): Promise<Foto> {
  if (!archivo.type.startsWith("image/")) throw new Error("Elegí una imagen (JPG, PNG o WebP).");
  if (archivo.size > MAX_ARCHIVO_MB * 1024 * 1024) throw new Error(`La foto pesa más de ${MAX_ARCHIVO_MB} MB.`);
  const id = nuevoId("f");

  if (await haySesion()) {
    const blob = await achicar(archivo, LADO_REAL, 0.82);
    const ruta = `${cuentaId}/${id}.jpg`;
    const { error } = await supabase().storage.from(BUCKET).upload(ruta, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error("No pudimos subir la foto. Probá de nuevo en un momento.");
    return { id, src: supabase().storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl };
  }

  return { id, src: await aDataUrl(await achicar(archivo, LADO_DEMO, 0.7)) };
}

// Borra el archivo del almacenamiento si la foto estaba ahí. Si falla, la foto igual sale de la galería.
export async function borrarFoto(cuentaId: string, foto: Foto): Promise<void> {
  if (foto.src.startsWith("data:") || !(await haySesion())) return;
  try {
    await supabase().storage.from(BUCKET).remove([`${cuentaId}/${foto.id}.jpg`]);
  } catch {
    // Queda un archivo suelto en el almacenamiento; no afecta a la persona.
  }
}
