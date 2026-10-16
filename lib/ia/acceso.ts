import { createClient } from "@supabase/supabase-js";
import { COSTO_USD } from "@/lib/admin/metricas";
import type { Formato, Plan } from "@/lib/tipos";
import { iaDisponible, MODELO } from "./generarTexto";

// Quién puede usar la IA y cuánto. Se llama desde /api/generar y /api/conversar, antes de gastar:
// - con la IA conectada, hace falta una sesión y que la cuenta sea de esa persona;
// - hay un tope de llamadas por mes según el plan;
// - sin clave de IA (modo demostración) el banco de textos de ejemplo es libre: no cuesta nada.
// Un uso normal del plan completo ronda los 40 a 70 pedidos al mes; el tope deja el doble de margen.
const TOPE_MENSUAL: Record<Plan, number> = { inicial: 100, avanzado: 200 };

// Videos del reel al mes: cuestan bastante más que un texto, así que tienen su propio tope. Alcanza para
// el reel y un reintento. Contamos pedidos, no solo los entregados.
export const TOPE_VIDEOS: Record<Plan, number> = { inicial: 0, avanzado: 2 };
export const OPERACIONES_VIDEO = ["video"];

// Fondos de portada con IA al mes (plan Imparable): tope de fondos aceptados y techo de intentos
// (aceptados o no) por cuenta, para que los rechazados de la revisión no cuesten sin límite.
export const TOPE_FONDOS_IA: Record<Plan, number> = { inicial: 0, avanzado: 20 };
export const TECHO_FONDOS_IA: Record<Plan, number> = { inicial: 0, avanzado: TOPE_FONDOS_IA.avanzado * 3 };
export type ResultadoFondoIA = "fondo-ia" | "fondo-ia-rechazado" | "fondo-ia-fallo";

// registrar anota la llamada en el uso del mes; con costoUsd guarda el costo real informado por el
// proveedor, y sin él, la estimación por formato.
type Aprobado = {
  ok: true;
  plan: Plan | null;
  // `modelo` es el que se anota (por defecto, el de texto; para el video, el de fal.ai).
  registrar: (formato?: Formato, costoUsd?: number, modelo?: string, tokensCache?: number) => Promise<void>;
  // Cuántos medios de estas operaciones generó la cuenta en el mes (null si no se pudo contar).
  mediosDelMes: (operaciones: string[]) => Promise<number | null>;
  // Sube un archivo a la carpeta de la cuenta y devuelve su dirección pública.
  subir: (nombre: string, bytes: ArrayBuffer, tipo: string) => Promise<string | null>;
  // Fondos con IA: reserva un intento (null si se acabó el tope o el techo), lo cierra con su resultado
  // y costo, y cuenta lo usado en el mes. Sin base (demo) no reservan nada.
  reservarFondoIA: (tope: number, techo: number) => Promise<number | null>;
  cerrarFondoIA: (id: number, resultado: ResultadoFondoIA, costoUsd: number) => Promise<void>;
  estadoFondosIA: () => Promise<{ aceptados: number; intentos: number } | null>;
};
type Resultado = Aprobado | { ok: false; respuesta: Response };

const rechazo = (estado: number, error: string): Resultado => ({
  ok: false,
  respuesta: Response.json({ error }, { status: estado }),
});

export async function autorizarIA(request: Request, cuentaId: unknown, operacion: string): Promise<Resultado> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!token || !url || !clave) {
    if (iaDisponible()) return rechazo(401, "Ingresá a tu cuenta para usar la inteligencia artificial.");
    return { ok: true, plan: null, registrar: async () => {}, mediosDelMes: async () => 0, subir: async () => null,
      reservarFondoIA: async () => null,
      cerrarFondoIA: async () => {},
      estadoFondosIA: async () => null,
    };
  }
  if (typeof cuentaId !== "string" || !cuentaId) return rechazo(400, "Falta indicar la cuenta.");

  const base = createClient(url, clave, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const usuario = await base.auth.getUser(token);
  if (usuario.error || !usuario.data.user) return rechazo(401, "Tu sesión venció. Volvé a ingresar.");

  // La seguridad por fila solo deja ver las cuentas de esta persona (o todas, si es administradora).
  const cuenta = await base.from("cuentas").select("id, plan, estado").eq("id", cuentaId).maybeSingle();
  if (cuenta.error || !cuenta.data) return rechazo(403, "Esa cuenta no es tuya.");
  if (cuenta.data.estado === "suspendida") return rechazo(403, "Esta cuenta está en pausa.");

  const tope = TOPE_MENSUAL[cuenta.data.plan as Plan] ?? TOPE_MENSUAL.inicial;
  const usadas = await base.rpc("uso_del_mes", { p_cuenta: cuentaId });
  if (typeof usadas.data === "number" && usadas.data >= tope) {
    return rechazo(429, "Llegaste al tope de pedidos de este mes. Escribinos si necesitás más.");
  }

  return {
    ok: true,
    plan: (cuenta.data.plan as Plan) ?? "inicial",
    registrar: async (formato, costoUsd, modelo, tokensCache) => {
      // La función SQL no guarda los tokens de caché todavía: por ahora solo quedan en el log del servidor.
      if (tokensCache) console.info("[ia] tokens leídos de la caché", tokensCache, operacion);
      await base.rpc("registrar_uso", {
        p_cuenta: cuentaId,
        p_operacion: operacion,
        p_modelo: iaDisponible() ? (modelo ?? MODELO) : "demo",
        p_costo: iaDisponible() ? (costoUsd ?? COSTO_USD[formato ?? "post"]) : 0,
      });
    },
    mediosDelMes: async (operaciones) => {
      const r = await base.rpc("uso_de_medios_del_mes", { p_cuenta: cuentaId, p_operaciones: operaciones });
      return typeof r.data === "number" ? r.data : null;
    },
    subir: async (nombre, bytes, tipo) => {
      const ruta = `${cuentaId}/${nombre}`;
      const { error } = await base.storage.from("fotos").upload(ruta, bytes, { contentType: tipo, upsert: false });
      if (error) {
        console.error("[acceso] subir", error.message);
        return null;
      }
      return base.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
    },
    reservarFondoIA: async (tope, techo) => {
      const r = await base.rpc("reservar_fondo_ia", { p_cuenta: cuentaId, p_tope: tope, p_techo: techo });
      if (r.error) {
        console.error("[acceso] reservarFondoIA", r.error.message);
        return null;
      }
      return typeof r.data === "number" ? r.data : typeof r.data === "string" ? Number(r.data) : null;
    },
    cerrarFondoIA: async (id, resultado, costoUsd) => {
      const r = await base.rpc("cerrar_fondo_ia", { p_id: id, p_resultado: resultado, p_costo: costoUsd });
      if (r.error) console.error("[acceso] cerrarFondoIA", r.error.message);
    },
    estadoFondosIA: async () => {
      const r = await base.rpc("estado_fondos_ia", { p_cuenta: cuentaId });
      const fila = (Array.isArray(r.data) ? r.data[0] : r.data) as { aceptados?: number; intentos?: number } | null;
      if (r.error || !fila) return null;
      return { aceptados: fila.aceptados ?? 0, intentos: fila.intentos ?? 0 };
    },
  };
}
