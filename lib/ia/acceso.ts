import { createClient } from "@supabase/supabase-js";
import { COSTO_USD } from "@/lib/admin/metricas";
import type { Formato, Plan } from "@/lib/tipos";
import { iaDisponible, MODELO } from "./generarTexto";

// Quién puede usar la IA y cuánto. Se llama desde /api/generar y /api/conversar, antes de gastar:
// - con la IA conectada, hace falta una sesión y que la cuenta sea de esa persona;
// - hay un tope de llamadas por mes según el plan;
// - sin clave de IA (modo demostración) el banco de textos de ejemplo es libre: no cuesta nada.
const TOPE_MENSUAL: Record<Plan, number> = { inicial: 150, avanzado: 300 };

// Imágenes y videos generados al mes: cuestan bastante más que un texto, así que tienen su propio tope.
// Contamos pedidos (también los que se rechazan en la revisión), no solo los entregados.
export const TOPE_MEDIOS: Record<Plan, { imagenes: number; videos: number }> = {
  inicial: { imagenes: 0, videos: 0 },
  avanzado: { imagenes: 40, videos: 3 },
};
export const OPERACIONES_IMAGEN = ["imagen", "edicion"];
export const OPERACIONES_VIDEO = ["video"];

// registrar anota la llamada en el uso del mes; con costoUsd guarda el costo real informado por el
// proveedor, y sin él, la estimación por formato.
type Aprobado = {
  ok: true;
  plan: Plan | null;
  registrar: (formato?: Formato, costoUsd?: number) => Promise<void>;
  // Cuántos medios de estas operaciones generó la cuenta en el mes (null si no se pudo contar).
  mediosDelMes: (operaciones: string[]) => Promise<number | null>;
  // Sube un archivo a la carpeta de la cuenta y devuelve su dirección pública.
  subir: (nombre: string, bytes: ArrayBuffer, tipo: string) => Promise<string | null>;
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
    return { ok: true, plan: null, registrar: async () => {}, mediosDelMes: async () => 0, subir: async () => null };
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
    registrar: async (formato, costoUsd) => {
      await base.rpc("registrar_uso", {
        p_cuenta: cuentaId,
        p_operacion: operacion,
        p_modelo: iaDisponible() ? MODELO : "demo",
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
  };
}
