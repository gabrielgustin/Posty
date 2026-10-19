import { autorizarIA } from "@/lib/ia/acceso";
import { protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { acotarJSON, acotarMemoria } from "@/lib/ia/entrada";
import { perfilDe } from "@/lib/ia/tipos";
import { limpiarContexto } from "@/lib/contexto-mes";
import { planificar, type PedidoPropuesta } from "@/lib/ia/planificar";
import { encuadrar, MAX_ENFOQUE, MAX_INSTRUCCION, MAX_TEMA } from "@/lib/propuesta";
import { respuestaEnFlujo } from "@/lib/ia/flujo";
import type { Avance } from "@/lib/ia/openrouter";
import { FORMATOS } from "@/lib/tipos";

// Armar la propuesta con IA tarda unos segundos; se le da margen antes de que el servidor corte.
export const maxDuration = 60;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function esPedido(dato: unknown): dato is PedidoPropuesta {
  const p = dato as PedidoPropuesta;
  return (
    typeof p?.estudio?.nombre === "string" &&
    typeof p.estudio.voz?.trato === "string" &&
    typeof p.estudio.rubro === "string" &&
    Array.isArray(p.estudio.areas) &&
    Array.isArray(p.estudio.temasProhibidos) &&
    typeof p.mes === "string" &&
    /^\d{4}-\d{2}$/.test(p.mes) &&
    typeof p.desde === "string" &&
    FECHA.test(p.desde) &&
    Array.isArray(p.ideas) &&
    p.ideas.length > 0 &&
    p.ideas.length <= 40 &&
    p.ideas.every(
      (i) =>
        typeof i?.id === "string" &&
        typeof i.fecha === "string" &&
        FECHA.test(i.fecha) &&
        i.formato in FORMATOS &&
        i.formato !== "historia" &&
        typeof i.tema === "string" &&
        i.tema.length <= MAX_TEMA &&
        typeof i.enfoque === "string" &&
        i.enfoque.length <= MAX_ENFOQUE &&
        typeof i.area === "string",
    ) &&
    (p.instruccion === undefined || (typeof p.instruccion === "string" && p.instruccion.trim().length > 0 && p.instruccion.length <= MAX_INSTRUCCION)) &&
    (p.charla === undefined ||
      (Array.isArray(p.charla) && p.charla.length <= 30 && p.charla.every((m) => typeof m?.texto === "string" && m.texto.length <= 2000))) &&
    Array.isArray(p.memoria)
  );
}

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.planificar);
  if (!lectura.ok) return lectura.respuesta;
  const cuerpo = lectura.dato;
  if (!esPedido(cuerpo)) return Response.json({ error: "Faltan datos para armar la propuesta." }, { status: 400 });
  // Sin sesión (la demostración del panel) no se usa la IA: se devuelve la propuesta base.
  const conSesion = Boolean(request.headers.get("authorization"));
  const acceso = conSesion ? await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "planificar", { cobra: "texto" }) : null;
  if (acceso && !acceso.ok) return acceso.respuesta;
  // Con sesión, la marca es la guardada en la base.
  const estudio = acceso?.ok && acceso.estudio ? perfilDe(acceso.estudio) : acotarJSON(cuerpo.estudio);
  // Las ideas que llegan del navegador también se encuadran: solo campos conocidos y con su tope.
  const ideas = encuadrar(cuerpo.ideas, cuerpo.ideas, {
    mes: cuerpo.mes,
    desde: cuerpo.desde,
    areas: estudio.areas,
    quitar: false,
  });
  const correr = async (avisar?: (avance: Avance) => void) => {
    const { uso, ...respuesta } = await planificar(
      {
        estudio,
        mes: cuerpo.mes,
        desde: cuerpo.desde,
        ideas,
        instruccion: cuerpo.instruccion?.trim(),
        charla: cuerpo.charla?.map((m) => ({ rol: m.rol === "usuario" ? "usuario" : "asistente", texto: m.texto })),
        contextoMes: limpiarContexto(cuerpo.contextoMes),
        memoria: acotarMemoria(cuerpo.memoria),
      },
      conSesion,
      avisar,
    );
    if (acceso?.ok) await acceso.registrar(uso, "post");
    return respuesta;
  };
  // Con `progreso`, la respuesta va en flujo para que la pantalla muestre cuánto lleva escrito.
  return (cuerpo as { progreso?: unknown }).progreso === true ? respuestaEnFlujo(correr) : Response.json(await correr());
}

export const POST = protegerRuta(manejar);
