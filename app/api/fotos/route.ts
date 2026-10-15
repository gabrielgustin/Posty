import { autorizarIA } from "@/lib/ia/acceso";
import { iaDisponible } from "@/lib/ia/openrouter";
import { ordenarFotos } from "@/lib/ia/similitud";
import { describirFoto } from "@/lib/ia/vision";

// Trabajo de IA sobre las fotos de la marca (plan Imparable):
//   describir → una descripción corta de la foto, que se guarda al subirla.
//   elegir    → ordena las fotos de la marca de la más a la menos cercana a un tema.
// Sin IA conectada devuelven un resultado neutro, para que la pantalla siga con su reparto normal.
const URL_PERMITIDA = /^https:\/\/[A-Za-z0-9.-]+\//;

export async function POST(request: Request) {
  const c = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!c) return Response.json({ error: "Faltan datos." }, { status: 400 });

  if (c.accion === "describir") {
    if (!iaDisponible()) return Response.json({ descripcion: "" });
    if (typeof c.url !== "string" || !URL_PERMITIDA.test(c.url)) return Response.json({ error: "La foto no es válida." }, { status: 400 });
    const acceso = await autorizarIA(request, c.cuentaId, "foto-describir");
    if (!acceso.ok) return acceso.respuesta;
    if (acceso.plan !== "avanzado") return Response.json({ error: "Las fotos propias son del plan Imparable." }, { status: 403 });
    try {
      const { descripcion, uso } = await describirFoto(c.url);
      await acceso.registrar(undefined, uso.costoUsd);
      return Response.json({ descripcion });
    } catch (e) {
      console.error("[fotos] describir", e);
      return Response.json({ descripcion: "" });
    }
  }

  if (c.accion === "elegir") {
    const fotos = Array.isArray(c.fotos) ? c.fotos : [];
    const validas = fotos
      .filter((f): f is { id: string; descripcion: string } => typeof f?.id === "string" && typeof f.descripcion === "string")
      .slice(0, 12)
      .map((f) => ({ id: f.id, descripcion: f.descripcion.slice(0, 300) }));
    const tema = typeof c.tema === "string" ? c.tema.slice(0, 200) : "";
    const neutro = Response.json({ orden: validas.map((f) => f.id) });
    if (!iaDisponible() || validas.length < 2 || tema.trim().length < 3) return neutro;
    const acceso = await autorizarIA(request, c.cuentaId, "foto-elegir");
    if (!acceso.ok) return acceso.respuesta;
    try {
      const { orden, uso } = await ordenarFotos(tema, validas);
      await acceso.registrar(undefined, uso.costoUsd);
      return Response.json({ orden });
    } catch (e) {
      console.error("[fotos] elegir", e);
      return neutro;
    }
  }

  return Response.json({ error: "Acción desconocida." }, { status: 400 });
}
