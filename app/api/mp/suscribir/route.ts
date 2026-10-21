import { createClient } from "@supabase/supabase-js";
import { leerJSON } from "@/lib/ia/cuerpo";
import { crearSuscripcion, ErrorMP, mpDisponible } from "@/lib/mp/api";
import { montoMensual } from "@/lib/mp/monto";
import { refrescarSuscripcion, sincronizarCuenta } from "@/lib/mp/sincronizar";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";
import { urlPublica } from "@/lib/sitio";
import type { Plan } from "@/lib/tipos";

// Suscripción mensual con Mercado Pago. Solo la persona dueña de la cuenta puede pedirla; el monto sale de la base
// (plan y marcas de la cuenta), nunca del navegador. Devuelve el enlace de Mercado Pago donde autoriza el cobro.
// La primera cobranza queda en el fin de la prueba (pruebaHasta): el primer mes es gratis.
const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });
const MARGEN_MS = 10 * 60_000; // start_date debe estar en el futuro

async function dueno(request: Request, cuentaId: unknown) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !clave || !hayClaveSecreta || !mpDisponible()) return { error: fallo(503, "El cobro todavía no está conectado.") };
  if (!token) return { error: fallo(401, "Ingresá a tu cuenta para suscribirte.") };
  if (typeof cuentaId !== "string" || !cuentaId) return { error: fallo(400, "Falta indicar la cuenta.") };

  const base = createClient(url, clave, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const usuario = await base.auth.getUser(token);
  if (usuario.error || !usuario.data.user) return { error: fallo(401, "Tu sesión venció. Volvé a ingresar.") };
  // La seguridad por fila solo deja ver las cuentas y membresías de esta persona.
  const [cuenta, rol] = await Promise.all([
    base.from("cuentas").select("id, plan, estado, perfil").eq("id", cuentaId).maybeSingle(),
    base.from("miembros").select("rol").eq("cuenta_id", cuentaId).eq("usuario_id", usuario.data.user.id).maybeSingle(),
  ]);
  if (cuenta.error || !cuenta.data) return { error: fallo(403, "Esa cuenta no es tuya.") };
  if (rol.data?.rol !== "dueno") return { error: fallo(403, "Solo quien creó la cuenta puede suscribirla.") };
  return { cuenta: cuenta.data, email: usuario.data.user.email ?? "" };
}

export async function POST(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, 2_000);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as { cuentaId?: unknown; email?: unknown } | null;
  const acceso = await dueno(request, c?.cuentaId);
  if (acceso.error) return acceso.error;
  const { cuenta } = acceso;
  const perfil = (cuenta.perfil ?? {}) as { grupo?: string; marcasContratadas?: number; reelMensual?: boolean; pruebaHasta?: string };

  // Las marcas extra del plan Multimarcas se cobran junto con la cuenta principal.
  if (perfil.grupo && perfil.grupo !== cuenta.id) return fallo(400, "Esta marca se cobra desde tu cuenta principal.");
  // Para probar con un comprador de prueba de Mercado Pago (su correo debe ser el del comprador de prueba).
  // Mercado Pago solo deja pagar a la cuenta cuyo correo coincide: la persona puede usar en Mercado Pago un correo
  // distinto del de Posty, así que lo elige ella (por defecto, el de su sesión).
  const elegido = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if (elegido && !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(elegido)) return fallo(400, "Revisá el correo: no parece válido.");
  const email = process.env.MP_EMAIL_PAGADOR_PRUEBA || elegido.slice(0, 120) || acceso.email;
  if (!email) return fallo(400, "Tu cuenta no tiene un correo asociado.");

  const admin = supabaseServidor();
  const previa = await admin.from("suscripciones").select("estado").eq("cuenta_id", cuenta.id).in("estado", ["autorizada", "pausada"]).maybeSingle();
  if (previa.data) return fallo(409, "Ya tenés una suscripción. Si querés cambiarla, escribinos.");

  const ajustes = await admin.from("ajustes").select("precios").eq("id", 1).maybeSingle();
  const monto = montoMensual(cuenta.plan as Plan, perfil, ajustes.data as { precios?: Record<string, number | null> } | null);

  const inicio = perfil.pruebaHasta ? new Date(`${perfil.pruebaHasta}T12:00:00-03:00`) : null;
  const enFuturo = inicio && inicio.getTime() > Date.now() + MARGEN_MS;

  try {
    const mp = await crearSuscripcion(
      {
        reason: "Posty",
        external_reference: cuenta.id,
        payer_email: email,
        back_url: urlPublica(`/${cuenta.id}/perfil?suscripcion=volvio`),
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: monto,
          currency_id: "ARS",
          ...(enFuturo ? { start_date: inicio.toISOString() } : {}),
        },
        status: "pending",
      },
      crypto.randomUUID(),
    );
    if (!mp.init_point) return fallo(502, "Mercado Pago no devolvió el enlace de pago. Probá de nuevo.");

    // Un intento anterior sin autorizar queda reemplazado por este.
    await admin.from("suscripciones").update({ estado: "cancelada" }).eq("cuenta_id", cuenta.id).eq("estado", "pendiente");
    const g = await admin.from("suscripciones").insert({
      cuenta_id: cuenta.id,
      proveedor: "mercadopago",
      id_externo: mp.id,
      plan: cuenta.plan,
      estado: "pendiente",
      monto,
      email_pagador: email,
      enlace_pago: mp.init_point,
    });
    if (g.error) {
      console.error("[mp] guardar suscripción", g.error.message);
      return fallo(500, "No pudimos guardar la suscripción. Probá de nuevo.");
    }
    return Response.json({ url: mp.init_point, monto, gratisHasta: enFuturo ? perfil.pruebaHasta : null });
  } catch (e) {
    console.error("[mp] crear suscripción", e instanceof Error ? e.message : e);
    // El detalle (mensaje de Mercado Pago) solo lo ve quien es dueño de la cuenta; ayuda a diagnosticar la conexión.
    const detalle = e instanceof Error ? e.message.slice(0, 200) : "";
    return Response.json(
      { error: "No pudimos conectar con Mercado Pago. Probá de nuevo en un rato.", detalle },
      { status: e instanceof ErrorMP && e.estado === 400 ? 400 : 502 },
    );
  }
}

// Estado de la suscripción de la cuenta, para mostrarlo en el Perfil.
export async function GET(request: Request): Promise<Response> {
  const cuentaId = new URL(request.url).searchParams.get("cuentaId");
  const acceso = await dueno(request, cuentaId);
  if (acceso.error) return acceso.error;
  const admin = supabaseServidor();
  const ultima = () =>
    admin.from("suscripciones").select("estado, monto, id_externo").eq("cuenta_id", acceso.cuenta.id).order("creada", { ascending: false }).limit(1).maybeSingle();
  let s = await ultima();
  // Al volver de Mercado Pago el aviso puede tardar o perderse: se consulta directo para mostrar el estado real.
  if (s.data?.id_externo && (s.data.estado === "pendiente" || s.data.estado === "autorizada")) {
    try {
      await refrescarSuscripcion(admin, s.data.id_externo);
      await sincronizarCuenta(admin, acceso.cuenta.id);
      s = await ultima();
    } catch (e) {
      console.error("[mp] refrescar", e instanceof Error ? e.message : e);
    }
  }
  return Response.json({ estado: s.data?.estado ?? null, monto: s.data?.monto ?? null });
}
