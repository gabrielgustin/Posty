import { leerJSON } from "@/lib/ia/cuerpo";
import { dueno, fallo } from "@/lib/mp/acceso";
import { conDescuento, normalizarCodigo, restaurarDesde } from "@/lib/mp/descuento";
import { crearSuscripcion, ErrorMP } from "@/lib/mp/api";
import { inicioDeCobro } from "@/lib/mp/inicio";
import { montoMensual } from "@/lib/mp/monto";
import { refrescarSuscripcion, sincronizarCuenta } from "@/lib/mp/sincronizar";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { urlPublica } from "@/lib/sitio";
import type { Plan } from "@/lib/tipos";

// Suscripción mensual con Mercado Pago. Solo la persona dueña de la cuenta puede pedirla; el monto sale de la base
// (plan y marcas de la cuenta), nunca del navegador. Devuelve el enlace de Mercado Pago donde autoriza el cobro.
// La primera cobranza queda en el fin de la prueba (pruebaHasta): el primer mes es gratis.
export async function POST(request: Request): Promise<Response> {
  const lectura = await leerJSON(request, 2_000);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as { cuentaId?: unknown; email?: unknown; codigo?: unknown } | null;
  const acceso = await dueno(request, c?.cuentaId);
  if (acceso.error) return acceso.error;
  const { cuenta } = acceso;
  const perfil = (cuenta.perfil ?? {}) as { grupo?: string; marcasContratadas?: number; reelMensual?: boolean; pruebaHasta?: string; revendedor?: string };

  // Marca blanca: las cuentas de un revendedor no pagan por Mercado Pago (el revendedor les cobra aparte).
  if (perfil.revendedor) return fallo(403, "Esta cuenta no se cobra por Mercado Pago.");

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
  const montoLleno = montoMensual(cuenta.plan as Plan, perfil, ajustes.data as { precios?: Record<string, number | null> } | null);

  // Si se dio de baja con un período ya pagado, el cobro nuevo arranca cuando ese período termina.
  const anterior = await admin.from("suscripciones").select("vigente_hasta").eq("cuenta_id", cuenta.id).not("vigente_hasta", "is", null).order("creada", { ascending: false }).limit(1).maybeSingle();
  const inicio = inicioDeCobro(perfil.pruebaHasta, anterior.data?.vigente_hasta as string | undefined);

  // Código de descuento: un uso por cuenta. El canje valida y gasta el uso en un paso; si algo falla más abajo, se devuelve.
  let descuento: { id: number; porcentaje: number; meses: number } | null = null;
  const codigo = typeof c?.codigo === "string" ? normalizarCodigo(c.codigo) : "";
  if (codigo) {
    const yaUsado = await admin.from("suscripciones").select("id").eq("cuenta_id", cuenta.id).not("descuento_id", "is", null).neq("estado", "pendiente").limit(1);
    if (yaUsado.error) return fallo(500, "No pudimos revisar el código. Probá de nuevo.");
    if (yaUsado.data.length) return fallo(409, "Esta cuenta ya usó un código de descuento.");
    const canje = await admin.rpc("canjear_descuento", { p_codigo: codigo });
    if (canje.error || !canje.data?.length) return fallo(400, canje.error?.message ?? "Ese código no está disponible.");
    descuento = canje.data[0];
  }
  const monto = descuento ? conDescuento(montoLleno, descuento.porcentaje) : montoLleno;
  const devolver = () => (descuento ? admin.rpc("devolver_descuento", { p_id: descuento.id }) : null);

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
          ...(inicio ? { start_date: inicio.toISOString() } : {}),
        },
        status: "pending",
      },
      crypto.randomUUID(),
    );
    if (!mp.init_point) {
      await devolver();
      return fallo(502, "Mercado Pago no devolvió el enlace de pago. Probá de nuevo.");
    }

    // Un intento anterior sin autorizar queda reemplazado por este.
    // Si ese intento llevaba un descuento, se le devuelve el uso.
    const reemplazadas = await admin.from("suscripciones").select("descuento_id").eq("cuenta_id", cuenta.id).eq("estado", "pendiente").not("descuento_id", "is", null);
    for (const r of reemplazadas.data ?? []) await admin.rpc("devolver_descuento", { p_id: r.descuento_id });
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
      ...(descuento
        ? { descuento_id: descuento.id, monto_lleno: montoLleno, descuento_hasta: restaurarDesde(inicio ?? new Date(), descuento.meses) }
        : {}),
    });
    if (g.error) {
      console.error("[mp] guardar suscripción", g.error.message);
      await devolver();
      return fallo(500, "No pudimos guardar la suscripción. Probá de nuevo.");
    }
    return Response.json({ url: mp.init_point, monto, montoLleno, gratisHasta: inicio ? inicio.toISOString().slice(0, 10) : null });
  } catch (e) {
    console.error("[mp] crear suscripción", e instanceof Error ? e.message : e);
    await devolver();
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
    admin.from("suscripciones").select("estado, monto, id_externo, vigente_hasta").eq("cuenta_id", acceso.cuenta.id).order("creada", { ascending: false }).limit(1).maybeSingle();
  let s = await ultima();
  // `rapido`: el aviso del panel solo necesita el estado y no debe consultar Mercado Pago en cada pantalla.
  const rapido = new URL(request.url).searchParams.get("rapido") === "1";
  // Al volver de Mercado Pago el aviso puede tardar o perderse: se consulta directo para mostrar el estado real.
  if (!rapido && s.data?.id_externo && (s.data.estado === "pendiente" || s.data.estado === "autorizada")) {
    try {
      await refrescarSuscripcion(admin, s.data.id_externo);
      await sincronizarCuenta(admin, acceso.cuenta.id);
      s = await ultima();
    } catch (e) {
      console.error("[mp] refrescar", e instanceof Error ? e.message : e);
    }
  }
  // Lo que se va a cobrar y desde cuándo, para mostrarlo antes de suscribirse (lo calcula el servidor, no el navegador).
  const perfil = (acceso.cuenta.perfil ?? {}) as { marcasContratadas?: number; reelMensual?: boolean; pruebaHasta?: string };
  const ajustes = await admin.from("ajustes").select("precios").eq("id", 1).maybeSingle();
  const montoPrevisto = montoMensual(acceso.cuenta.plan as Plan, perfil, ajustes.data as { precios?: Record<string, number | null> } | null);
  const inicio = inicioDeCobro(perfil.pruebaHasta, s.data?.vigente_hasta as string | undefined);
  return Response.json({
    estado: s.data?.estado ?? null,
    monto: s.data?.monto ?? null,
    vigenteHasta: s.data?.vigente_hasta ?? null,
    montoPrevisto,
    primerCobro: inicio ? inicio.toISOString().slice(0, 10) : null,
  });
}
