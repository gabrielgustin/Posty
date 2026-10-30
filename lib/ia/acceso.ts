import { createClient } from "@supabase/supabase-js";
import { COSTO_USD } from "@/lib/admin/metricas";
import type { Estudio, EstadoCuenta, Formato, Plan } from "@/lib/tipos";
import { estudioDeCuenta } from "./entrada";
import { fijarAnotador, type TipoError } from "./errores";
import { iaDisponible, MODELO } from "./generarTexto";
import type { Uso } from "./openrouter";

// Quién puede usar la IA y cuánto. Se llama desde las rutas de /api, antes de gastar:
// - con la IA conectada, hace falta una sesión y que la cuenta sea de esa persona;
// - los topes del mes por categoría y el ritmo por minuto los decide la BASE (reservar_pedido,
//   reservar_video, reservar_fondo_ia): acá no hay ningún número de tope, solo se traduce la respuesta;
// - sin clave de IA (modo demostración) el banco de textos de ejemplo es libre: no cuesta nada.

// Qué se descuenta del cupo de este pedido: "texto" (generar, conversar, ajustar, planificar), "foto"
// (describir y elegir fotos) o "ninguno" (video y fondos con IA, que reservan su propio cupo).
export type Cobra = "texto" | "foto" | "ninguno";

export type ResultadoFondoIA = "fondo-ia" | "fondo-ia-rechazado" | "fondo-ia-fallo";

export interface TopeDelMes {
  tope: number;
  usados: number;
}
export type TopesDelMes = Record<"texto" | "foto" | "video" | "fondo", TopeDelMes>;

export const MENSAJE_PRUEBA =
  "Tu cuenta está en prueba: los reels y los fondos con IA se habilitan cuando se active.";

// Lo que responde reservar_pedido cuando no deja pasar, traducido a estado HTTP y mensaje para la persona.
export function traducirMotivo(motivo: string | null | undefined): { estado: number; error: string } {
  switch (motivo) {
    case "tope":
      return { estado: 429, error: "Llegaste al tope de pedidos de este mes. Escribinos si necesitás más." };
    case "tope-sitio":
      return { estado: 429, error: "Ya leímos tu sitio 3 veces este mes. Probá de nuevo el mes que viene." };
    case "minuto":
      return { estado: 429, error: "Vas muy rápido: esperá un minuto y probá de nuevo." };
    case "suspendida":
      return { estado: 403, error: "Esta cuenta está en pausa." };
    case "plan":
      return { estado: 403, error: "Esto es del plan Imparable." };
    case "prueba":
      return { estado: 403, error: MENSAJE_PRUEBA };
    default:
      return { estado: 503, error: "No pudimos comprobar tu uso del mes. Probá de nuevo." };
  }
}

// Cierra el pedido en la base. Con la migración nueva se anotan también la duración y el id del proveedor;
// si la base todavía tiene la función vieja (sin esos dos parámetros) se reintenta una vez como siempre.
type LlamadaRpc = (funcion: string, args: Record<string, unknown>) => PromiseLike<{ error: { code?: string; message: string } | null }>;

export const faltaLaFuncion = (error: { code?: string; message?: string } | null | undefined) =>
  Boolean(error) && (error!.code === "PGRST202" || error!.code === "42883" || /could not find the function/i.test(error!.message ?? ""));

export async function cerrarPedidoEnBase(
  rpc: LlamadaRpc,
  basicos: Record<string, unknown>,
  extra: { duracionMs?: number; idProveedor?: string },
): Promise<{ message: string } | null> {
  const nuevo = { ...basicos, p_duracion_ms: extra.duracionMs ?? null, p_id_proveedor: extra.idProveedor ?? null };
  const r = await rpc("cerrar_pedido", nuevo);
  if (!r.error) return null;
  if (!faltaLaFuncion(r.error)) return r.error;
  const viejo = await rpc("cerrar_pedido", basicos);
  return viejo.error;
}

type FilaVideo = { trabajo: number; estado: string; url: string | null };

type Aprobado = {
  ok: true;
  // Hay una sesión verificada (false solo en la demostración sin IA).
  sesion: boolean;
  plan: Plan | null;
  estado: EstadoCuenta | null;
  // La marca guardada en la base (sin logo y con largos acotados), o null si no hay sesión o no tiene la
  // forma esperada. Con sesión se usa en lugar de lo que mande el navegador.
  estudio: Estudio | null;
  // Perfil crudo de la cuenta (para saber, por ejemplo, si es Multimarcas).
  perfil: Record<string, unknown> | null;
  // Cierra la reserva del pedido con lo que se gastó de verdad (costo y tokens). Sin `uso` anota la
  // estimación por formato. Solo hace algo si el pedido reservó cupo (cobra "texto" o "foto").
  // `modelo` es el que se anota (por defecto, el de texto).
  registrar: (uso?: Uso, formato?: Formato, modelo?: string) => Promise<void>;
  // Anota un error de esta ruta (sin esperar y sin lanzar jamás). La ruta es el nombre de la operación.
  registrarError: (tipo: TipoError, estado?: number, ms?: number, modelo?: string) => void;
  // Sube un archivo a la carpeta de la cuenta y devuelve su dirección pública.
  subir: (nombre: string, bytes: ArrayBuffer, tipo: string) => Promise<string | null>;
  // Tope y usados del mes por categoría, tal como los calcula la base (null si no se pudo leer).
  topes: () => Promise<TopesDelMes | null>;
  // Fondos con IA: reserva un intento (null si se acabó el tope o el techo), lo cierra con su resultado
  // y costo, y cuenta lo usado en el mes. Sin base (demo) no reservan nada.
  reservarFondoIA: (tope: number, techo: number) => Promise<number | null>;
  cerrarFondoIA: (id: number, resultado: ResultadoFondoIA, costoUsd: number) => Promise<void>;
  estadoFondosIA: () => Promise<{ aceptados: number; intentos: number } | null>;
  // Video: ver supabase/migrations/20261020000000_blindaje_ia.sql. Fallan con un Error si la base no responde.
  reservarVideo: () => Promise<number | null>;
  marcarVideo: (
    trabajo: number,
    estado: "enviado" | "fallo" | "listo",
    datos?: { pedidoFal?: string; costoUsd?: number; url?: string; modelo?: string },
  ) => Promise<boolean>;
  buscarVideo: (pedidoFal: string) => Promise<FilaVideo | null>;
  tomarVideo: (pedidoFal: string) => Promise<FilaVideo | null>;
};
type Resultado = Aprobado | { ok: false; respuesta: Response };

const rechazo = (estado: number, error: string): Resultado => ({
  ok: false,
  respuesta: Response.json({ error }, { status: estado }),
});

// Cuando una categoría tiene tope 0 o ya se llenó, dice por qué en palabras de la persona.
export function respuestaSinCupo(a: Pick<Aprobado, "plan" | "estado" | "perfil">, categoria: "video" | "fondo", t: TopeDelMes | null): Response {
  const que = categoria === "video" ? "El reel animado" : "Los fondos con IA";
  const dato = (estado: number, error: string) => Response.json({ error }, { status: estado });
  if (a.plan !== "avanzado") return dato(403, `${que} es del plan Imparable.`);
  if (a.estado === "prueba") return dato(403, MENSAJE_PRUEBA);
  if (t && t.tope === 0) {
    return categoria === "video" && a.perfil && "marcasContratadas" in a.perfil
      ? dato(403, "Tu plan no incluye el reel mensual. Escribinos si querés sumarlo.")
      : dato(403, `${que} no está disponible en tu plan.`);
  }
  return dato(429, categoria === "video" ? "Llegaste al tope de reels animados de este mes." : "Llegaste al tope de fondos con IA de este mes.");
}

export async function autorizarIA(
  request: Request,
  cuentaId: unknown,
  operacion: string,
  { cobra }: { cobra: Cobra },
): Promise<Resultado> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!token || !url || !clave) {
    if (iaDisponible()) return rechazo(401, "Ingresá a tu cuenta para usar la inteligencia artificial.");
    return {
      ok: true,
      sesion: false,
      plan: null,
      estado: null,
      estudio: null,
      perfil: null,
      registrar: async () => {},
      registrarError: () => {},
      subir: async () => null,
      topes: async () => null,
      reservarFondoIA: async () => null,
      cerrarFondoIA: async () => {},
      estadoFondosIA: async () => null,
      reservarVideo: async () => null,
      marcarVideo: async () => false,
      buscarVideo: async () => null,
      tomarVideo: async () => null,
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
  const cuenta = await base.from("cuentas").select("id, plan, estado, perfil").eq("id", cuentaId).maybeSingle();
  if (cuenta.error || !cuenta.data) return rechazo(403, "Esa cuenta no es tuya.");
  if (cuenta.data.estado === "suspendida") return rechazo(403, "Esta cuenta está en pausa.");

  // Texto y fotos: el cupo del mes y el ritmo se reservan en la base, con la cuenta bloqueada.
  let reserva: number | null = null;
  if (cobra !== "ninguno") {
    const r = await base.rpc("reservar_pedido", { p_cuenta: cuentaId, p_operacion: operacion });
    if (r.error) {
      console.error("[acceso] reservar_pedido", r.error.message);
      return rechazo(503, traducirMotivo(undefined).error);
    }
    const fila = (Array.isArray(r.data) ? r.data[0] : r.data) as { reserva?: number | string | null; motivo?: string | null } | null;
    if (!fila || fila.reserva == null) {
      const { estado, error } = traducirMotivo(fila?.motivo);
      return rechazo(estado, error);
    }
    reserva = Number(fila.reserva);
  }

  const plan = (cuenta.data.plan as Plan) ?? "inicial";
  const estadoCuenta = cuenta.data.estado as EstadoCuenta;
  const perfil = (cuenta.data.perfil as Record<string, unknown> | null) ?? null;

  const comprobarVideo = (error: { message: string } | null, accion: string) => {
    if (error) {
      console.error(`[acceso] ${accion}`, error.message);
      throw new Error(`No pudimos hablar con la base (${accion}).`);
    }
  };

  // Sin esperar: anotar un error no debe demorar la respuesta ni romperla, ni siquiera si la migración falta.
  const registrarError = (tipo: TipoError, estado?: number, ms?: number, modelo?: string) => {
    try {
      void Promise.resolve(
        base.rpc("registrar_error_ia", {
          p_cuenta: cuentaId,
          p_ruta: operacion,
          p_tipo: tipo,
          p_estado: estado ?? null,
          p_ms: ms === undefined ? null : Math.round(ms),
          p_modelo: modelo ?? null,
        }),
      ).then(
        () => {},
        () => {},
      );
    } catch {
      // nada
    }
  };
  fijarAnotador(registrarError);

  return {
    ok: true,
    sesion: true,
    plan,
    estado: estadoCuenta,
    estudio: estudioDeCuenta({ id: cuenta.data.id as string, plan, estado: estadoCuenta, perfil }),
    perfil,
    registrar: async (uso, formato, modelo) => {
      if (reserva === null) return;
      const id = reserva;
      reserva = null; // se cierra una sola vez
      const conIA = iaDisponible();
      const error = await cerrarPedidoEnBase((fn, args) => base.rpc(fn, args), {
        p_id: id,
        p_modelo: conIA ? (modelo ?? MODELO) : "demo",
        p_costo: conIA ? (uso?.costoUsd ?? COSTO_USD[formato ?? "post"]) : 0,
        p_tokens_entrada: Math.round(uso?.tokensEntrada ?? 0),
        p_tokens_salida: Math.round(uso?.tokensSalida ?? 0),
        p_tokens_cache: Math.round(uso?.tokensCache ?? 0),
      }, { duracionMs: uso?.duracionMs === undefined ? undefined : Math.round(uso.duracionMs), idProveedor: uso?.idProveedor });
      if (error) console.error("[acceso] cerrar_pedido", error.message);
    },
    registrarError,
    subir: async (nombre, bytes, tipo) => {
      const ruta = `${cuentaId}/${nombre}`;
      const { error } = await base.storage.from("fotos").upload(ruta, bytes, { contentType: tipo, upsert: false });
      if (error) {
        console.error("[acceso] subir", error.message);
        return null;
      }
      return base.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
    },
    topes: async () => {
      const r = await base.rpc("topes_del_mes", { p_cuenta: cuentaId });
      if (r.error || !Array.isArray(r.data)) return null;
      const filas = r.data as { categoria: string; tope: number; usados: number }[];
      const de = (c: string): TopeDelMes => {
        const f = filas.find((x) => x.categoria === c);
        return { tope: f?.tope ?? 0, usados: f?.usados ?? 0 };
      };
      return { texto: de("texto"), foto: de("foto"), video: de("video"), fondo: de("fondo") };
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
    reservarVideo: async () => {
      const r = await base.rpc("reservar_video", { p_cuenta: cuentaId });
      comprobarVideo(r.error, "reservar_video");
      return r.data == null ? null : Number(r.data);
    },
    marcarVideo: async (trabajo, estado, datos) => {
      const r = await base.rpc("marcar_video", {
        p_trabajo: trabajo,
        p_estado: estado,
        p_pedido_fal: datos?.pedidoFal ?? null,
        p_costo: datos?.costoUsd ?? 0,
        p_url: datos?.url ?? null,
        p_modelo: datos?.modelo ?? null,
      });
      comprobarVideo(r.error, "marcar_video");
      return r.data === true;
    },
    buscarVideo: async (pedidoFal) => {
      const r = await base
        .from("trabajos_video")
        .select("id, estado, url")
        .eq("cuenta_id", cuentaId)
        .eq("pedido_fal", pedidoFal)
        .maybeSingle();
      comprobarVideo(r.error, "buscar_video");
      return r.data ? { trabajo: Number(r.data.id), estado: r.data.estado as string, url: (r.data.url as string | null) ?? null } : null;
    },
    tomarVideo: async (pedidoFal) => {
      const r = await base.rpc("tomar_video", { p_cuenta: cuentaId, p_pedido_fal: pedidoFal });
      comprobarVideo(r.error, "tomar_video");
      const fila = (Array.isArray(r.data) ? r.data[0] : r.data) as { r_trabajo?: number | string; r_estado?: string; r_url?: string | null } | null;
      if (!fila || fila.r_trabajo == null || !fila.r_estado) return null;
      return { trabajo: Number(fila.r_trabajo), estado: fila.r_estado, url: fila.r_url ?? null };
    },
  };
}
