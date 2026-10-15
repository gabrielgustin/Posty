import { autorizarIA } from "@/lib/ia/acceso";
import { conversar } from "@/lib/ia/conversar";
import { MAX_BYTES_IMAGEN_GUIA, MAX_IMAGENES_GUIA, PREFIJO_IMAGEN_GUIA, type Charla } from "@/lib/ia/tipos";

function esCharla(dato: unknown): dato is Charla {
  const c = dato as Charla;
  return (
    typeof c?.estudio?.nombre === "string" &&
    typeof c.estudio.voz?.trato === "string" &&
    Array.isArray(c.estudio.temasProhibidos) &&
    Array.isArray(c.mensajes) &&
    c.mensajes.length > 0 &&
    c.mensajes.length <= 60 &&
    c.mensajes.every((m) => typeof m.texto === "string" && m.texto.length <= 2000) &&
    c.mensajes.at(-1)?.rol === "usuario" &&
    Array.isArray(c.memoria)
  );
}

function imagenesValidas(c: Charla) {
  return c.mensajes.every(
    (m) =>
      m.imagenes === undefined ||
      (m.rol === "usuario" &&
        Array.isArray(m.imagenes) &&
        m.imagenes.length <= MAX_IMAGENES_GUIA &&
        m.imagenes.every(
          (i) => typeof i === "string" && i.startsWith(PREFIJO_IMAGEN_GUIA) && i.length <= MAX_BYTES_IMAGEN_GUIA * 1.4,
        )),
  );
}

export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  if (!esCharla(cuerpo)) return Response.json({ error: "Faltan datos para continuar la conversación." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "conversar");
  if (!acceso.ok) return acceso.respuesta;
  if (!imagenesValidas(cuerpo)) return Response.json({ error: "Las imágenes no son válidas." }, { status: 400 });
  const conImagenes = cuerpo.mensajes.some((m) => m.imagenes?.length);
  // Solo el plan Imparable puede guiar las piezas con imágenes; en demostración (sin sesión) se ignoran.
  if (conImagenes && acceso.plan !== null && acceso.plan !== "avanzado") {
    return Response.json({ error: "Guiar con imágenes es del plan Imparable." }, { status: 403 });
  }
  const { costoUsd, ...respuesta } = await conversar(cuerpo);
  await acceso.registrar("post", costoUsd);
  return Response.json(respuesta);
}
