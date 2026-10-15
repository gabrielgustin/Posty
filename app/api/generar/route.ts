import { autorizarIA } from "@/lib/ia/acceso";
import { limpiarContexto } from "@/lib/contexto-mes";
import { falDisponible } from "@/lib/ia/fal";
import { generarTexto, iaDisponible } from "@/lib/ia/generarTexto";
import type { Solicitud } from "@/lib/ia/tipos";
import { MAX_ENFOQUE } from "@/lib/propuesta";
import { FORMATOS } from "@/lib/tipos";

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
    (s.enfoque === undefined || (typeof s.enfoque === "string" && s.enfoque.length <= MAX_ENFOQUE))
  );
}

export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  // Consulta liviana para que la pantalla sepa si hay IA conectada.
  if (cuerpo?.consulta === "estado") return Response.json({ ia: iaDisponible(), medios: iaDisponible() && falDisponible() });
  if (!esSolicitud(cuerpo)) return Response.json({ error: "Faltan datos para generar la pieza." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "generar");
  if (!acceso.ok) return acceso.respuesta;
  // Solo viajan los campos conocidos y con su tope de largo.
  const { costoUsd, ...resultado } = await generarTexto({ ...cuerpo, contextoMes: limpiarContexto(cuerpo.contextoMes) });
  // Se anota con el costo real que informó el proveedor (o la estimación si no hubo llamada).
  await acceso.registrar(cuerpo.formato, costoUsd);
  return Response.json(resultado);
}
