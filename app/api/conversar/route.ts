import { autorizarIA } from "@/lib/ia/acceso";
import { metaDe } from "@/lib/ia/version";
import { protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { acotarJSON, acotarMemoria } from "@/lib/ia/entrada";
import { SIN_USO } from "@/lib/ia/openrouter";
import { conversar } from "@/lib/ia/conversar";
import { MAX_BYTES_IMAGEN_GUIA, MAX_IMAGENES_GUIA, PREFIJO_IMAGEN_GUIA, perfilDe, type Borrador, type Charla } from "@/lib/ia/tipos";

// Imágenes guía en toda la conversación: cada una pesa hasta ≈ 0,8 MB y el cuerpo tiene tope.
const MAX_IMAGENES_TOTAL = 6;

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
  const todas = c.mensajes.flatMap((m) => (Array.isArray(m.imagenes) ? m.imagenes : []));
  return (
    todas.length <= MAX_IMAGENES_TOTAL &&
    c.mensajes.every(
      (m) =>
        m.imagenes === undefined ||
        (m.rol === "usuario" &&
          Array.isArray(m.imagenes) &&
          m.imagenes.length <= MAX_IMAGENES_GUIA &&
          m.imagenes.every(
            (i) => typeof i === "string" && i.startsWith(PREFIJO_IMAGEN_GUIA) && i.length <= MAX_BYTES_IMAGEN_GUIA * 1.4,
          )),
    )
  );
}

// La pieza que sale de la conversación lleva su procedencia dentro del contenido. Si este turno no la
// cambió, conserva la que ya tenía (por ejemplo, la de una pieza que se está corrigiendo).
function conMeta<R extends { borrador: Borrador | null; origen: "claude" | "ejemplo" | "generico" }>(r: R, anterior: Borrador | null): R {
  if (!r.borrador) return r;
  const sin = (b: Borrador | null) => (b ? JSON.stringify({ ...b, contenido: { ...b.contenido, meta: undefined } }) : "");
  const cambio = sin(r.borrador) !== sin(anterior);
  const meta = cambio ? metaDe(r.origen) : (r.borrador.contenido.meta ?? anterior?.contenido.meta);
  return meta ? { ...r, borrador: { ...r.borrador, contenido: { ...r.borrador.contenido, meta } } } : r;
}

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.conversar);
  if (!lectura.ok) return lectura.respuesta;
  const cuerpo = lectura.dato;
  if (!esCharla(cuerpo)) return Response.json({ error: "Faltan datos para continuar la conversación." }, { status: 400 });
  // Antes de reservar cupo, para no gastar un pedido en algo que se iba a rechazar igual.
  if (!imagenesValidas(cuerpo)) return Response.json({ error: "Las imágenes no son válidas." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "conversar", { cobra: "texto" });
  if (!acceso.ok) return acceso.respuesta;
  const conImagenes = cuerpo.mensajes.some((m) => m.imagenes?.length);
  // Solo el plan Imparable puede guiar las piezas con imágenes; en demostración (sin sesión) se ignoran.
  if (conImagenes && acceso.plan !== null && acceso.plan !== "avanzado") {
    await acceso.registrar(SIN_USO); // el pedido ya había reservado cupo: se cierra sin costo
    return Response.json({ error: "Guiar con imágenes es del plan Imparable." }, { status: 403 });
  }
  // Con sesión, la marca es la guardada en la base; la memoria y el borrador llegan acotados.
  const charla: Charla = {
    estudio: acceso.estudio ? perfilDe(acceso.estudio) : acotarJSON(cuerpo.estudio),
    mensajes: cuerpo.mensajes.map((m) => ({ ...m, texto: m.texto.slice(0, 2000) })),
    borrador: cuerpo.borrador ? acotarJSON(cuerpo.borrador) : null,
    memoria: acotarMemoria(cuerpo.memoria),
  };
  const { uso, ...respuesta } = await conversar(charla);
  await acceso.registrar(uso, "post");
  return Response.json(conMeta(respuesta, charla.borrador));
}

export const POST = protegerRuta(manejar);
