import { autorizarIA, OPERACIONES_VIDEO, TOPE_VIDEOS } from "@/lib/ia/acceso";
import { archivoDe, consultarTrabajo, MODELOS_FAL, costoFal, enviarTrabajo, ErrorFal, falDisponible, trabajoValido } from "@/lib/ia/fal";
import { pedidoDeVideo } from "@/lib/ia/medios";
import { iaDisponible } from "@/lib/ia/openrouter";

// Video del reel (plan Imparable y Multimarcas). Dos acciones:
//   crear  → valida, cuenta contra el tope del mes y envía el trabajo a fal.ai.
//   estado → consulta el trabajo; al terminar, guarda el clip en la carpeta de la cuenta y devuelve su
//            dirección.
// El trabajo tarda un par de minutos: la pantalla consulta cada pocos segundos.
export const maxDuration = 60;

const MAX_BYTES = 28 * 1024 * 1024;
// La imagen a animar es una foto de la marca (dirección pública) o su fondo armado en el navegador.
const MAX_IMAGEN_EMBEBIDA = 3_000_000;
const IMAGEN_EMBEBIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });

export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!cuerpo) return fallo(400, "Faltan datos.");
  if (!iaDisponible() || !falDisponible()) return fallo(503, "El reel animado todavía no está conectado.");

  if (cuerpo.accion === "crear") return crear(request, cuerpo);
  if (cuerpo.accion === "estado") return estado(request, cuerpo);
  return fallo(400, "Acción desconocida.");
}

async function crear(request: Request, c: Record<string, unknown>) {
  const tema = typeof c.tema === "string" ? c.tema : "";
  if (tema.trim().length < 3) return fallo(400, "Faltan datos.");
  const url = c.url;
  const valida =
    typeof url === "string" &&
    ((url.startsWith("https://") && url.length < 2000) || (url.length <= MAX_IMAGEN_EMBEBIDA && IMAGEN_EMBEBIDA.test(url)));
  if (!valida) return fallo(400, "Falta la imagen para animar.");
  const segundos = c.segundos === 10 ? 10 : 5;

  const acceso = await autorizarIA(request, c.cuentaId, "video");
  if (!acceso.ok) return acceso.respuesta;
  if (acceso.plan !== "avanzado") return fallo(403, "El reel animado es del plan Imparable.");

  const tope = TOPE_VIDEOS.avanzado;
  const usados = await acceso.mediosDelMes(OPERACIONES_VIDEO);
  if (usados === null) return fallo(503, "No pudimos comprobar tu uso del mes. Probá de nuevo.");
  if (usados >= tope) return fallo(429, "Llegaste al tope de reels animados de este mes.");

  try {
    const trabajo = await enviarTrabajo("video", pedidoDeVideo({ imagenUrl: url as string, tema, segundos }));
    // El costo se anota al enviar: es cuando fal.ai lo cobra.
    await acceso.registrar(undefined, costoFal(trabajo.segundos), MODELOS_FAL.video);
    return Response.json({ trabajo, usados: usados + 1, tope });
  } catch (e) {
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos pedir el video.");
  }
}

async function estado(request: Request, c: Record<string, unknown>) {
  if (!trabajoValido(c.trabajo)) return fallo(400, "El trabajo no es válido.");
  const acceso = await autorizarIA(request, c.cuentaId, "estado-medio");
  if (!acceso.ok) return acceso.respuesta;
  if (acceso.plan !== "avanzado") return fallo(403, "El reel animado es del plan Imparable.");

  try {
    const r = await consultarTrabajo(c.trabajo);
    if (r.estado === "fallo") return Response.json({ estado: "fallo", aviso: r.aviso });
    if (r.estado !== "listo") return Response.json({ estado: r.estado });

    const origen = archivoDe(r.salida);
    if (!origen) return Response.json({ estado: "fallo", aviso: "El servicio no devolvió ningún video." });
    const descarga = await fetch(origen, { signal: AbortSignal.timeout(45_000) });
    if (!descarga.ok) return Response.json({ estado: "fallo", aviso: "No pudimos traer el video generado." });
    const bytes = await descarga.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return Response.json({ estado: "fallo", aviso: "El video generado es demasiado grande." });

    const url = await acceso.subir(`ia-${crypto.randomUUID()}.mp4`, bytes, "video/mp4");
    if (!url) return Response.json({ estado: "fallo", aviso: "No pudimos guardar el video." });
    return Response.json({ estado: "listo", url });
  } catch (e) {
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos consultar el video.");
  }
}
