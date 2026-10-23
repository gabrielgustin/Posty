import { actualizarMonto, mpDisponible } from "@/lib/mp/api";
import { refrescarSuscripcion, sincronizarCuenta } from "@/lib/mp/sincronizar";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

// Tarea diaria (vercel.json). Red de seguridad por si se perdió un aviso: vuelve a pedir a Mercado Pago el estado de
// las suscripciones vivas y deja cada cuenta suspendida o activa según corresponde (lib/mp/estado.ts).
// Vercel manda "Authorization: Bearer <CRON_SECRET>" solo si CRON_SECRET está definida en las variables del proyecto.
export async function GET(request: Request): Promise<Response> {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || !hayClaveSecreta) return new Response("sin configurar", { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("no autorizado", { status: 401 });

  const admin = supabaseServidor();
  const vivas = await admin.from("suscripciones").select("cuenta_id, id_externo").in("estado", ["pendiente", "autorizada", "pausada"]);
  if (vivas.error) return new Response(vivas.error.message, { status: 500 });
  // Cuentas principales en prueba (las marcas extra se resuelven desde la principal).
  const enPrueba = await admin.from("cuentas").select("id").eq("estado", "prueba").is("perfil->>grupo", null);
  if (enPrueba.error) return new Response(enPrueba.error.message, { status: 500 });

  // Cuentas activas con la suscripción cancelada (baja): hay que suspenderlas cuando se acaba el período pagado.
  const canceladas = await admin.from("suscripciones").select("cuenta_id").eq("estado", "cancelada");
  if (canceladas.error) return new Response(canceladas.error.message, { status: 500 });
  const idsCanceladas = [...new Set(canceladas.data.map((s) => s.cuenta_id as string))];
  const deBaja = idsCanceladas.length
    ? await admin.from("cuentas").select("id").eq("estado", "activa").is("perfil->>grupo", null).in("id", idsCanceladas)
    : { data: [], error: null };
  if (deBaja.error) return new Response(deBaja.error.message, { status: 500 });

  const resumen = { revisadas: 0, cambiadas: 0, errores: 0 };
  const cuentas = new Set([...vivas.data.map((s) => s.cuenta_id as string), ...enPrueba.data.map((c) => c.id as string), ...deBaja.data.map((c) => c.id as string)]);
  for (const s of vivas.data) {
    if (!mpDisponible() || !s.id_externo) continue;
    try {
      await refrescarSuscripcion(admin, s.id_externo as string);
    } catch (e) {
      resumen.errores++;
      console.error("[cron] suscripción", s.id_externo, e instanceof Error ? e.message : e);
    }
  }
  for (const id of cuentas) {
    resumen.revisadas++;
    try {
      if (await sincronizarCuenta(admin, id)) resumen.cambiadas++;
    } catch (e) {
      resumen.errores++;
      console.error("[cron] cuenta", id, e instanceof Error ? e.message : e);
    }
  }

  // Descuentos terminados: el monto de Mercado Pago vuelve al precio completo (vale desde el próximo cobro).
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const terminados = await admin
    .from("suscripciones")
    .select("id, id_externo, monto_lleno")
    .not("descuento_id", "is", null)
    .eq("descuento_restaurado", false)
    .in("estado", ["pendiente", "autorizada", "pausada"])
    .lte("descuento_hasta", hoy);
  for (const s of terminados.data ?? []) {
    try {
      if (mpDisponible() && s.id_externo) await actualizarMonto(s.id_externo as string, Number(s.monto_lleno));
      await admin.from("suscripciones").update({ monto: s.monto_lleno, descuento_restaurado: true, actualizada: new Date().toISOString() }).eq("id", s.id);
    } catch (e) {
      resumen.errores++;
      console.error("[cron] restaurar precio", s.id_externo, e instanceof Error ? e.message : e);
    }
  }
  return Response.json(resumen);
}
