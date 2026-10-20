import { ErrorMP } from "@/lib/mp/api";
import { verificarFirma } from "@/lib/mp/firma";
import { guardarCobro, guardarSuscripcion, sincronizarCuenta } from "@/lib/mp/sincronizar";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

// Avisos (webhooks) de Mercado Pago. Se confía solo en la firma x-signature; del aviso se toma únicamente el tipo y
// el id, y el estado real se pide a la API de Mercado Pago. Si algo falla devolvemos 500 y Mercado Pago reintenta.
const TIPOS = ["subscription_preapproval", "subscription_authorized_payment"];

export async function POST(request: Request): Promise<Response> {
  const secreto = process.env.MP_WEBHOOK_SECRET;
  if (!secreto || !hayClaveSecreta) return new Response("sin configurar", { status: 503 });

  const url = new URL(request.url);
  const cuerpo = (await request.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
  const dataId = url.searchParams.get("data.id") ?? (cuerpo?.data?.id != null ? String(cuerpo.data.id) : null);
  const tipo = url.searchParams.get("type") ?? cuerpo?.type ?? "";

  const ok = verificarFirma({
    secreto,
    firma: request.headers.get("x-signature"),
    requestId: request.headers.get("x-request-id"),
    // La firma se calcula con el id de la dirección (data.id); el del cuerpo no está firmado.
    dataId: url.searchParams.get("data.id"),
  });
  if (!ok) return new Response("firma inválida", { status: 401 });
  if (!dataId || !TIPOS.includes(tipo)) return new Response("ignorado", { status: 200 });

  const admin = supabaseServidor();
  const evento = await admin.from("eventos_cobro").insert({ tipo, id_recurso: dataId }).select("id").single();
  try {
    const cuentaId =
      tipo === "subscription_preapproval" ? await guardarSuscripcion(admin, dataId) : await guardarCobro(admin, dataId);
    if (cuentaId) await sincronizarCuenta(admin, cuentaId);
    if (evento.data) await admin.from("eventos_cobro").update({ procesado: new Date().toISOString() }).eq("id", evento.data.id);
    return new Response("ok", { status: 200 });
  } catch (e) {
    // Un recurso que Mercado Pago no conoce (ej. el aviso de prueba del panel) no se reintenta: se anota y se responde 200.
    if (e instanceof ErrorMP && e.estado === 404) {
      if (evento.data) await admin.from("eventos_cobro").update({ error: "recurso inexistente" }).eq("id", evento.data.id);
      return new Response("ignorado", { status: 200 });
    }
    const mensaje = e instanceof Error ? e.message : String(e);
    console.error("[mp] webhook", tipo, dataId, mensaje);
    if (evento.data) await admin.from("eventos_cobro").update({ error: mensaje.slice(0, 300) }).eq("id", evento.data.id);
    return new Response("error", { status: 500 });
  }
}
