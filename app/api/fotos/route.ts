import { autorizarIA } from "@/lib/ia/acceso";
import { anotarError, protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { iaDisponible, MODELO_EMBEDDINGS } from "@/lib/ia/openrouter";
import { ordenarFotos } from "@/lib/ia/similitud";
import { describirFoto } from "@/lib/ia/vision";

// Trabajo de IA sobre las fotos de la marca (plan Imparable):
//   describir → una descripción corta de la foto, que se guarda al subirla.
//   elegir    → ordena las fotos de la marca de la más a la menos cercana a un tema.
// Sin IA conectada devuelven un resultado neutro, para que la pantalla siga con su reparto normal.
// Cada pedido descuenta del cupo de fotos del mes (aparte del de texto) y las cuentas en prueba no lo tienen.

// La foto tiene que ser de la carpeta de esta cuenta en nuestro almacenamiento: no se mira cualquier dirección.
function fotoDeLaCuenta(url: string, cuentaId: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  return url.startsWith(`${base.replace(/\/+$/, "")}/storage/v1/object/public/fotos/${cuentaId}/`);
}

async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.fotos);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as Record<string, unknown> | null;
  if (!c) return Response.json({ error: "Faltan datos." }, { status: 400 });

  if (c.accion === "describir") {
    if (!iaDisponible()) return Response.json({ descripcion: "" });
    if (typeof c.url !== "string" || typeof c.cuentaId !== "string" || !fotoDeLaCuenta(c.url, c.cuentaId)) {
      return Response.json({ error: "La foto no es válida." }, { status: 400 });
    }
    const acceso = await autorizarIA(request, c.cuentaId, "foto-describir", { cobra: "foto" });
    if (!acceso.ok) return acceso.respuesta;
    try {
      const { descripcion, uso } = await describirFoto(c.url);
      await acceso.registrar(uso);
      return Response.json({ descripcion });
    } catch (e) {
      anotarError(e);
      console.error("[fotos] describir", e);
      await acceso.registrar(); // el cupo ya estaba reservado: se cierra
      return Response.json({ descripcion: "" });
    }
  }

  if (c.accion === "elegir") {
    const fotos = Array.isArray(c.fotos) ? c.fotos : [];
    const validas = fotos
      .filter((f): f is { id: string; descripcion: string } => typeof f?.id === "string" && typeof f.descripcion === "string")
      .slice(0, 12)
      .map((f) => ({ id: f.id.slice(0, 80), descripcion: f.descripcion.slice(0, 300) }));
    const tema = typeof c.tema === "string" ? c.tema.slice(0, 200) : "";
    const neutro = Response.json({ orden: validas.map((f) => f.id) });
    if (!iaDisponible() || validas.length < 2 || tema.trim().length < 3) return neutro;
    const acceso = await autorizarIA(request, c.cuentaId, "foto-elegir", { cobra: "foto" });
    if (!acceso.ok) return acceso.respuesta;
    try {
      const { orden, uso } = await ordenarFotos(tema, validas);
      await acceso.registrar(uso, undefined, MODELO_EMBEDDINGS);
      return Response.json({ orden });
    } catch (e) {
      anotarError(e);
      console.error("[fotos] elegir", e);
      await acceso.registrar();
      return neutro;
    }
  }

  return Response.json({ error: "Acción desconocida." }, { status: 400 });
}

export const POST = protegerRuta(manejar);
