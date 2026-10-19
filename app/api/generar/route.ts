import { autorizarIA } from "@/lib/ia/acceso";
import { protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { acotarJSON, acotarMemoria } from "@/lib/ia/entrada";
import { limpiarContexto } from "@/lib/contexto-mes";
import { falDisponible } from "@/lib/ia/fal";
import { respuestaEnFlujo } from "@/lib/ia/flujo";
import type { Avance } from "@/lib/ia/openrouter";
import { generarTexto, iaDisponible } from "@/lib/ia/generarTexto";
import { perfilDe, type Solicitud } from "@/lib/ia/tipos";
import { metaDe } from "@/lib/ia/version";
import { MAX_ENFOQUE } from "@/lib/propuesta";
import { FORMATOS } from "@/lib/tipos";

// El armado de una pieza con IA tarda unos segundos; se le da margen antes de que el servidor corte.
export const maxDuration = 60;

function esSolicitud(dato: unknown): dato is Solicitud {
  const s = dato as Solicitud;
  return (
    typeof s?.tema === "string" &&
    s.tema.trim().length > 2 &&
    s.tema.length <= 200 &&
    typeof s.area === "string" &&
    s.formato in FORMATOS &&
    typeof s.estudio?.nombre === "string" &&
    typeof s.estudio.voz?.trato === "string" &&
    typeof s.estudio.rubro === "string" &&
    Array.isArray(s.estudio.temasProhibidos) &&
    (s.comentario === undefined || (typeof s.comentario === "string" && s.comentario.length <= 600)) &&
    (s.mes === undefined || (typeof s.mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.mes))) &&
    (s.ahorro === undefined || typeof s.ahorro === "boolean") &&
    (s.enfoque === undefined || (typeof s.enfoque === "string" && s.enfoque.length <= MAX_ENFOQUE))
  );
}

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.generar);
  if (!lectura.ok) return lectura.respuesta;
  const cuerpo = lectura.dato;
  // Consulta liviana para que la pantalla sepa si hay IA conectada.
  if ((cuerpo as { consulta?: unknown } | null)?.consulta === "estado") {
    return Response.json({ ia: iaDisponible(), medios: iaDisponible() && falDisponible() });
  }
  if (!esSolicitud(cuerpo)) return Response.json({ error: "Faltan datos para generar la pieza." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "generar", { cobra: "texto" });
  if (!acceso.ok) return acceso.respuesta;
  // Con sesión, la marca es la guardada en la base; solo viajan los campos conocidos y con su tope de largo.
  const solicitud: Solicitud = {
    estudio: acceso.estudio ? perfilDe(acceso.estudio) : acotarJSON(cuerpo.estudio),
    tema: cuerpo.tema,
    formato: cuerpo.formato,
    area: cuerpo.area.slice(0, 200),
    comentario: cuerpo.comentario,
    anterior: cuerpo.anterior === undefined ? undefined : acotarJSON(cuerpo.anterior),
    memoria: acotarMemoria(cuerpo.memoria),
    contextoMes: limpiarContexto(cuerpo.contextoMes),
    enfoque: cuerpo.enfoque,
    mes: cuerpo.mes,
    ahorro: cuerpo.ahorro,
  };
  const correr = async (avisar?: (avance: Avance) => void) => {
    const { uso, ...resultado } = await generarTexto(solicitud, avisar);
    // Se anota con el costo y los tokens reales que informó el proveedor (o la estimación si no hubo llamada).
    await acceso.registrar(uso, cuerpo.formato);
    return { ...resultado, meta: metaDe(resultado.origen) };
  };
  // Con `progreso`, la respuesta va en flujo para que la pantalla muestre cuánto lleva escrito.
  return (cuerpo as { progreso?: unknown }).progreso === true ? respuestaEnFlujo(correr) : Response.json(await correr());
}

export const POST = protegerRuta(manejar);
