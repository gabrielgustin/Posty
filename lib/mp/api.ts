// Llamadas al servidor de Mercado Pago. Solo servidor: MP_ACCESS_TOKEN nunca llega al navegador.
const BASE = "https://api.mercadopago.com";

export const mpDisponible = () => Boolean(process.env.MP_ACCESS_TOKEN);

export class ErrorMP extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }
}

async function pedir<T>(ruta: string, init: RequestInit & { idempotencia?: string } = {}): Promise<T> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new ErrorMP("Mercado Pago no está conectado.", 503);
  const { idempotencia, ...resto } = init;
  const r = await fetch(`${BASE}${ruta}`, {
    ...resto,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(idempotencia ? { "X-Idempotency-Key": idempotencia } : {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const cuerpo = (await r.json().catch(() => ({}))) as T & { message?: string };
  if (!r.ok) throw new ErrorMP(cuerpo.message ?? `Mercado Pago respondió ${r.status}.`, r.status);
  return cuerpo;
}

export interface Suscripcion {
  id: string;
  status: string; // pending | authorized | paused | cancelled
  external_reference?: string;
  init_point?: string;
  next_payment_date?: string;
}

export interface CobroDeSuscripcion {
  id: number;
  preapproval_id: string;
  transaction_amount: number;
  debit_date?: string;
  payment?: { id: number; status: string }; // approved | rejected | …
}

export interface NuevaSuscripcion {
  reason: string;
  external_reference: string;
  payer_email: string;
  back_url: string;
  auto_recurring: {
    frequency: 1;
    frequency_type: "months";
    transaction_amount: number;
    currency_id: "ARS";
    start_date?: string;
  };
  status: "pending";
}

export const crearSuscripcion = (cuerpo: NuevaSuscripcion, idempotencia: string) =>
  pedir<Suscripcion>("/preapproval", { method: "POST", body: JSON.stringify(cuerpo), idempotencia });

export const obtenerSuscripcion = (id: string) => pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`);

export const obtenerCobro = (id: string) => pedir<CobroDeSuscripcion>(`/authorized_payments/${encodeURIComponent(id)}`);

// Cobros de una suscripción (más nuevos primero). Sirve para recuperar cobros si se perdió un aviso.
export const listarCobros = async (preapprovalId: string) =>
  (await pedir<{ results?: CobroDeSuscripcion[] }>(`/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}`)).results ?? [];

export interface PagoMP {
  status: string;
  transaction_details?: { net_received_amount?: number };
  fee_details?: { amount: number; fee_payer?: string }[];
}

// Pago ya acreditado: de acá salen la comisión real de Mercado Pago y lo que efectivamente recibimos.
export const obtenerPago = (id: string | number) => pedir<PagoMP>(`/v1/payments/${encodeURIComponent(String(id))}`);

// Cambia lo que se cobra cada mes (vale desde el próximo cobro). Sirve para sacar un descuento cuando termina.
export const actualizarMonto = (id: string, monto: number) =>
  pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ auto_recurring: { transaction_amount: monto, currency_id: "ARS" } }) });

// Cancela la suscripción (no se puede reactivar). Cancelar una ya cancelada no da error.
export const cancelarSuscripcion = (id: string) =>
  pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
