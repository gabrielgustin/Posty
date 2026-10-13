import { autorizarIA } from "@/lib/ia/acceso";
import { conversar } from "@/lib/ia/conversar";
import type { Charla } from "@/lib/ia/tipos";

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

export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  if (!esCharla(cuerpo)) return Response.json({ error: "Faltan datos para continuar la conversación." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "conversar");
  if (!acceso.ok) return acceso.respuesta;
  await acceso.registrar("post");
  return Response.json(await conversar(cuerpo));
}
