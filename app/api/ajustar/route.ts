import { autorizarIA } from "@/lib/ia/acceso";
import { ajustarPieza, esPedidoAjuste } from "@/lib/ia/ajustar";

// "¿Querés cambiar algo?": devuelve un patch validado sobre el diseño y los textos de la pieza, o una
// aclaración. Misma autorización, topes y registro de costo que /api/generar. No guarda nada: la pieza
// se guarda en el navegador solo si la persona acepta el cambio.
export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  if (!esPedidoAjuste(cuerpo)) return Response.json({ error: "Faltan datos para cambiar la pieza." }, { status: 400 });
  const acceso = await autorizarIA(request, (cuerpo.estudio as { id?: unknown }).id, "ajustar");
  if (!acceso.ok) return acceso.respuesta;
  const { costoUsd, ...respuesta } = await ajustarPieza({ ...cuerpo, pedido: cuerpo.pedido.trim() });
  await acceso.registrar(cuerpo.pieza.formato, costoUsd);
  return Response.json(respuesta);
}
