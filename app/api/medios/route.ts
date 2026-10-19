import { autorizarIA, respuestaSinCupo } from "@/lib/ia/acceso";
import { anotarError, protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import {
  archivoDe,
  consultarTrabajo,
  costoFal,
  enviarTrabajo,
  ErrorFal,
  falDisponible,
  MODELOS_FAL,
  pedidoDe,
  trabajoValido,
} from "@/lib/ia/fal";
import { pedidoDeVideo } from "@/lib/ia/medios";
import { iaDisponible } from "@/lib/ia/openrouter";

// Video del reel (plan Imparable y Multimarcas con reel). Dos acciones:
//   crear  → reserva el cupo del mes en la base (reservar_video) y envía el trabajo a fal.ai.
//   estado → consulta el trabajo, que tiene que ser de la cuenta; al terminar, UNA sola consulta guarda
//            el clip en la carpeta de la cuenta (tomar_video) y todas devuelven la misma dirección.
// El trabajo tarda un par de minutos: la pantalla consulta cada pocos segundos. El video no descuenta del
// tope de pedidos de texto: tiene el suyo, que decide la base.
export const maxDuration = 60;

const MAX_BYTES = 28 * 1024 * 1024;
// La imagen a animar es una foto de la marca (dirección pública) o su fondo armado en el navegador.
const MAX_IMAGEN_EMBEBIDA = 3_000_000;
const IMAGEN_EMBEBIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });
const sinBase = () => fallo(503, "No pudimos comprobar tu uso del mes. Probá de nuevo.");

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.medios);
  if (!lectura.ok) return lectura.respuesta;
  const cuerpo = lectura.dato as Record<string, unknown> | null;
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

  const acceso = await autorizarIA(request, c.cuentaId, "video", { cobra: "ninguno" });
  if (!acceso.ok) return acceso.respuesta;
  if (!acceso.sesion) return fallo(401, "Ingresá a tu cuenta para usar la inteligencia artificial.");

  const topes = await acceso.topes();
  if (!topes) return sinBase();

  // El cupo se toma ANTES de llamar a fal.ai, con la cuenta bloqueada en la base: dos pedidos a la vez no
  // pueden pasarse del tope. Si no hay cupo (tope, plan sin reel, cuenta en prueba) la base devuelve null.
  let trabajo: number | null;
  try {
    trabajo = await acceso.reservarVideo();
  } catch {
    return sinBase();
  }
  if (trabajo === null) return respuestaSinCupo(acceso, "video", topes.video);

  const inicio = Date.now();
  try {
    const enviado = await enviarTrabajo("video", pedidoDeVideo({ imagenUrl: url as string, tema, segundos }));
    const pedido = pedidoDe(enviado);
    if (!pedido) throw new ErrorFal("El servicio de imágenes devolvió una respuesta inesperada.");
    // El costo se anota al enviar: es cuando fal.ai lo cobra.
    await acceso.marcarVideo(trabajo, "enviado", { pedidoFal: pedido, costoUsd: costoFal(enviado.segundos), modelo: MODELOS_FAL.video });
    return Response.json({ trabajo: enviado, usados: topes.video.usados + 1, tope: topes.video.tope });
  } catch (e) {
    anotarError(e, { ms: Date.now() - inicio, modelo: MODELOS_FAL.video });
    // El cupo ya estaba tomado: el trabajo queda como fallido (cuenta igual en el mes).
    await acceso.marcarVideo(trabajo, "fallo").catch(() => {});
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos pedir el video.");
  }
}

async function estado(request: Request, c: Record<string, unknown>) {
  if (!trabajoValido(c.trabajo)) return fallo(400, "El trabajo no es válido.");
  // Las dos direcciones del trabajo tienen que nombrar el mismo pedido: sin eso no se puede atar a la cuenta.
  const pedido = pedidoDe(c.trabajo);
  if (!pedido) return fallo(400, "El trabajo no es válido.");

  // Consultar no cuesta cupo: la autorización solo verifica la sesión y la cuenta.
  const acceso = await autorizarIA(request, c.cuentaId, "estado-medio", { cobra: "ninguno" });
  if (!acceso.ok) return acceso.respuesta;
  if (!acceso.sesion) return fallo(401, "Ingresá a tu cuenta para usar la inteligencia artificial.");

  try {
    // Solo se consulta un trabajo que la base tiene a nombre de esta cuenta.
    const fila = await acceso.buscarVideo(pedido);
    if (!fila) return fallo(403, "Ese video no es de esta cuenta.");
    if (fila.estado === "listo" && fila.url) return Response.json({ estado: "listo", url: fila.url });
    if (fila.estado === "fallo") return Response.json({ estado: "fallo", aviso: "No se pudo crear. Probá de nuevo." });

    const r = await consultarTrabajo(c.trabajo);
    if (r.estado === "fallo") {
      await acceso.marcarVideo(fila.trabajo, "fallo");
      return Response.json({ estado: "fallo", aviso: r.aviso });
    }
    if (r.estado !== "listo") return Response.json({ estado: r.estado });

    const origen = archivoDe(r.salida);
    if (!origen) {
      await acceso.marcarVideo(fila.trabajo, "fallo");
      return Response.json({ estado: "fallo", aviso: "El servicio no devolvió ningún video." });
    }

    // Una sola consulta baja y sube el mp4: la base le dice "guardar" a una y a las demás, cómo va.
    const tomado = await acceso.tomarVideo(pedido);
    if (!tomado) return fallo(403, "Ese video no es de esta cuenta.");
    if (tomado.estado === "listo" && tomado.url) return Response.json({ estado: "listo", url: tomado.url });
    if (tomado.estado === "fallo") return Response.json({ estado: "fallo", aviso: "No se pudo crear. Probá de nuevo." });
    if (tomado.estado !== "guardar") return Response.json({ estado: "armando" });

    const falloAlGuardar = async (aviso: string) => {
      await acceso.marcarVideo(tomado.trabajo, "fallo").catch(() => {});
      return Response.json({ estado: "fallo", aviso });
    };
    const descarga = await fetch(origen, { signal: AbortSignal.timeout(45_000) }).catch(() => null);
    if (!descarga?.ok) return falloAlGuardar("No pudimos traer el video generado.");
    const bytes = await descarga.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return falloAlGuardar("El video generado es demasiado grande.");

    const guardado = await acceso.subir(`ia-${crypto.randomUUID()}.mp4`, bytes, "video/mp4");
    if (!guardado) return falloAlGuardar("No pudimos guardar el video.");
    if (!(await acceso.marcarVideo(tomado.trabajo, "listo", { url: guardado }))) return falloAlGuardar("No pudimos guardar el video.");
    return Response.json({ estado: "listo", url: guardado });
  } catch (e) {
    anotarError(e, { modelo: MODELOS_FAL.video });
    return fallo(502, e instanceof ErrorFal ? e.message : "No pudimos consultar el video.");
  }
}

export const POST = protegerRuta(manejar);
