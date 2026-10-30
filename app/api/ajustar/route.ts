import { autorizarIA } from "@/lib/ia/acceso";
import { protegerRuta } from "@/lib/ia/errores";
import { ajustarPieza, esPedidoAjuste } from "@/lib/ia/ajustar";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { acotarJSON } from "@/lib/ia/entrada";
import { perfilDe } from "@/lib/ia/tipos";

// "¿Querés cambiar algo?": devuelve un patch validado sobre el diseño y los textos de la pieza, o una
// aclaración. Misma autorización, topes y registro de costo que /api/generar. No guarda nada: la pieza
// se guarda en el navegador solo si la persona acepta el cambio.
async function manejar(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, LIMITES.ajustar);
  if (!lectura.ok) return lectura.respuesta;
  const cuerpo = lectura.dato;
  if (!esPedidoAjuste(cuerpo)) return Response.json({ error: "Faltan datos para cambiar la pieza." }, { status: 400 });
  // Sin sesión (la demostración del panel) no se usa la IA: responden las reglas de ejemplo, sin costo.
  const conSesion = Boolean(request.headers.get("authorization"));
  const acceso = conSesion ? await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "ajustar", { cobra: "texto" }) : null;
  if (acceso && !acceso.ok) return acceso.respuesta;
  // Con sesión, la marca (perfil, colores y tipografía) es la guardada en la base.
  const base = acceso?.ok ? acceso.estudio : null;
  const estudio = base
    ? { ...perfilDe(base), colores: base.colores, tipografia: base.tipografia }
    : { ...acotarJSON(cuerpo.estudio), colores: cuerpo.estudio.colores, tipografia: cuerpo.estudio.tipografia };
  const { uso, ...respuesta } = await ajustarPieza({ estudio, pieza: cuerpo.pieza, pedido: cuerpo.pedido.trim() }, conSesion);
  if (acceso?.ok) await acceso.registrar(uso, cuerpo.pieza.formato);
  return Response.json(respuesta);
}

export const POST = protegerRuta(manejar);
