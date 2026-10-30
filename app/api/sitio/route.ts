import { autorizarIA } from "@/lib/ia/acceso";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { protegerRuta } from "@/lib/ia/errores";
import { iaDisponible, motivoDeError, SIN_USO } from "@/lib/ia/openrouter";
import { extraerDelSitio, type PropuestasSitio } from "@/lib/ia/sitio/extraer";
import { ErrorSitio, leerSitio, validarUrl, type MotivoSitio } from "@/lib/ia/sitio/lector";

// «Leer mi sitio»: lee el sitio web guardado en el perfil y devuelve PROPUESTAS de datos para el perfil y de ideas. No guarda
// nada: la persona elige qué sumar. Usa la dirección guardada en la base, nunca una que mande el navegador.
export const maxDuration = 60;

const MENSAJES: Record<MotivoSitio, string> = {
  invalida: "Esa dirección no es un sitio público. Revisala en tu perfil.",
  robots: "Tu sitio pide que no lo lean robots, así que no lo podemos leer.",
  inaccesible: "No pudimos abrir tu sitio. Revisá la dirección y probá de nuevo en un rato.",
  "usa-js": "No pudimos leer tu sitio: parece que se arma con programas que no podemos abrir. Podés completar tu perfil a mano.",
  tiempo: "Tu sitio tardó demasiado en responder. Probá de nuevo en un rato.",
};

// Lo que se ve en la demostración (sin sesión): nunca sale a la red.
const EJEMPLO: PropuestasSitio = {
  descripcion: { texto: "Estudio que acompaña a familias en sus trámites, en lenguaje claro.", cita: "Te acompañamos en cada trámite" },
  areas: [{ texto: "Divorcios por mutuo acuerdo", cita: "Divorcios por mutuo acuerdo" }],
  diferenciales: [{ texto: "Primera consulta sin costo", cita: "primera consulta sin costo" }],
  preguntas: [{ texto: "¿Cuánto tarda un divorcio?", cita: "¿Cuánto tarda un divorcio?" }],
  proceso: [],
  errores: [],
  datos: [],
  ideas: [{ texto: "Cómo es la primera consulta, paso a paso", cita: "primera consulta sin costo" }],
};

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.sitio);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as { cuentaId?: unknown; esMiSitio?: unknown } | null;
  if (c?.esMiSitio !== true) return Response.json({ error: "Confirmá que es el sitio de tu marca." }, { status: 400 });

  if (!request.headers.get("authorization") || !iaDisponible()) return Response.json({ demo: true, propuestas: EJEMPLO });

  const acceso = await autorizarIA(request, c.cuentaId, "leer-sitio", { cobra: "texto" });
  if (!acceso.ok) {
    // Hasta que la base conozca la operación nueva, la reserva falla: se avisa sin dar vueltas.
    if (acceso.respuesta.status === 503) return Response.json({ error: "Leer tu sitio todavía no está disponible." }, { status: 503 });
    return acceso.respuesta;
  }
  const marca = acceso.estudio;
  const direccion = marca?.contacto.web?.trim() ?? "";
  if (!marca || !validarUrl(direccion)) {
    await acceso.registrar(SIN_USO);
    return Response.json({ error: "Cargá primero la dirección de tu sitio web en el perfil." }, { status: 400 });
  }
  try {
    const sitio = await leerSitio(direccion);
    const { propuestas, uso } = await extraerDelSitio(sitio, { nombre: marca.nombre, rubro: marca.rubro });
    await acceso.registrar(uso);
    if (!propuestas) return Response.json({ error: "No pudimos sacar datos de tu sitio. Probá de nuevo en un rato." }, { status: 502 });
    return Response.json({ propuestas, paginas: sitio.paginas.length });
  } catch (e) {
    await acceso.registrar(SIN_USO);
    if (e instanceof ErrorSitio) return Response.json({ error: MENSAJES[e.motivo], motivo: e.motivo }, { status: e.motivo === "robots" || e.motivo === "usa-js" ? 422 : 502 });
    console.error("[sitio]", motivoDeError(e));
    return Response.json({ error: "No pudimos leer tu sitio. Probá de nuevo en un rato." }, { status: 502 });
  }
}

export const POST = protegerRuta(manejar);
