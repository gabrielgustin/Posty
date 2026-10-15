import { autorizarIA, OPERACIONES_IMAGEN, OPERACIONES_VIDEO, TOPE_MEDIOS } from "@/lib/ia/acceso";
import { archivoDe, consultarTrabajo, costoFal, enviarTrabajo, ErrorFal, falDisponible, trabajoValido, TIPOS_MEDIO, type TipoMedio } from "@/lib/ia/fal";
import { coloresValidos, pedidoDeEdicion, pedidoDeFondo, pedidoDeVideo } from "@/lib/ia/medios";
import { iaDisponible } from "@/lib/ia/openrouter";
import { revisarImagen } from "@/lib/ia/vision";
import { FORMATOS, type Formato } from "@/lib/tipos";

// Imágenes y video con IA. Dos acciones:
//   crear  → valida, cuenta contra el tope del mes y envía el trabajo a fal.ai.
//   estado → consulta el trabajo; al terminar, revisa la imagen (sin texto ni personas), la guarda en
//            la carpeta de la cuenta y devuelve su dirección.
// Los trabajos tardan segundos o minutos: la pantalla consulta cada pocos segundos.
export const maxDuration = 60;

const MAX_BYTES = 28 * 1024 * 1024;
const URL_PERMITIDA = /^(https:\/\/[A-Za-z0-9.-]+\/|data:image\/(jpeg|png|webp);base64,)/;

const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });

export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!cuerpo) return fallo(400, "Faltan datos.");
  if (!iaDisponible() || !falDisponible()) return fallo(503, "Las imágenes con IA todavía no están conectadas.");

  const cuentaId = cuerpo.cuentaId;
  if (cuerpo.accion === "crear") return crear(request, cuerpo, cuentaId);
  if (cuerpo.accion === "estado") return estado(request, cuerpo, cuentaId);
  return fallo(400, "Acción desconocida.");
}

async function crear(request: Request, c: Record<string, unknown>, cuentaId: unknown) {
  const tipo = c.tipo as TipoMedio;
  if (!TIPOS_MEDIO.includes(tipo)) return fallo(400, "Tipo de imagen desconocido.");
  const formato = c.formato as Formato;
  if (!(formato in FORMATOS)) return fallo(400, "Formato desconocido.");
  const tema = typeof c.tema === "string" ? c.tema : "";
  const rubro = typeof c.rubro === "string" ? c.rubro : "";
  if (tema.trim().length < 3 || !rubro) return fallo(400, "Faltan datos.");

  let entrada: Record<string, unknown>;
  if (tipo === "imagen") {
    if (!coloresValidos(c.colores)) return fallo(400, "Faltan los colores de la marca.");
    entrada = pedidoDeFondo({ tema, rubro, formato, colores: c.colores });
  } else if (tipo === "edicion") {
    if (!coloresValidos(c.colores)) return fallo(400, "Faltan los colores de la marca.");
    if (typeof c.url !== "string" || !URL_PERMITIDA.test(c.url)) return fallo(400, "La foto no es válida.");
    entrada = pedidoDeEdicion({ fotoUrl: c.url, rubro, formato, colores: c.colores });
  } else {
    if (typeof c.url !== "string" || !c.url.startsWith("https://")) return fallo(400, "Falta la imagen para animar.");
    entrada = pedidoDeVideo({ imagenUrl: c.url, tema, segundos: c.segundos === 10 ? 10 : 5 });
  }

  const acceso = await autorizarIA(request, cuentaId, tipo);
  if (!acceso.ok) return acceso.respuesta;
  if (acceso.plan !== "avanzado") return fallo(403, "Las imágenes con IA son del plan Imparable.");

  const esVideo = tipo === "video";
  const tope = esVideo ? TOPE_MEDIOS.avanzado.videos : TOPE_MEDIOS.avanzado.imagenes;
  const usados = await acceso.mediosDelMes(esVideo ? OPERACIONES_VIDEO : OPERACIONES_IMAGEN);
  if (usados === null) return fallo(503, "No pudimos comprobar tu uso del mes. Probá de nuevo.");
  if (usados >= tope) {
    return fallo(429, esVideo ? "Llegaste al tope de videos de este mes." : "Llegaste al tope de imágenes con IA de este mes.");
  }

  try {
    const trabajo = await enviarTrabajo(tipo, entrada);
    // El costo se anota al enviar: es cuando fal.ai lo cobra, aunque después la imagen no pase la revisión.
    await acceso.registrar(undefined, costoFal(tipo, trabajo.segundos));
    return Response.json({ trabajo, usados: usados + 1, tope });
  } catch (e) {
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos pedir la imagen.");
  }
}

async function estado(request: Request, c: Record<string, unknown>, cuentaId: unknown) {
  if (!trabajoValido(c.trabajo)) return fallo(400, "El trabajo no es válido.");
  const trabajo = c.trabajo;
  const acceso = await autorizarIA(request, cuentaId, "estado-medio");
  if (!acceso.ok) return acceso.respuesta;
  if (acceso.plan !== "avanzado") return fallo(403, "Las imágenes con IA son del plan Imparable.");

  try {
    const r = await consultarTrabajo(trabajo);
    if (r.estado === "fallo") return Response.json({ estado: "fallo", aviso: r.aviso });
    if (r.estado !== "listo") return Response.json({ estado: r.estado });

    const origen = archivoDe(r.salida);
    if (!origen) return Response.json({ estado: "fallo", aviso: "El servicio no devolvió ningún archivo." });

    if (trabajo.tipo !== "video") {
      // Solo se entrega lo que pasa la revisión: sin letras y sin personas.
      const revision = await revisarImagen(origen);
      await acceso.registrar(undefined, revision.uso.costoUsd);
      if (!revision.aceptable) return Response.json({ estado: "rechazada", aviso: revision.motivo });
    }

    const descarga = await fetch(origen, { signal: AbortSignal.timeout(45_000) });
    if (!descarga.ok) return Response.json({ estado: "fallo", aviso: "No pudimos traer el archivo generado." });
    const bytes = await descarga.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return Response.json({ estado: "fallo", aviso: "El archivo generado es demasiado grande." });

    const esVideo = trabajo.tipo === "video";
    const nombre = `ia-${crypto.randomUUID()}.${esVideo ? "mp4" : "jpg"}`;
    const url = await acceso.subir(nombre, bytes, esVideo ? "video/mp4" : "image/jpeg");
    if (!url) return Response.json({ estado: "fallo", aviso: "No pudimos guardar el archivo." });
    return Response.json({ estado: "listo", url });
  } catch (e) {
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos consultar el trabajo.");
  }
}
