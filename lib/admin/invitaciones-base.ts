import { supabase, hayBaseDeDatos } from "@/lib/supabase/cliente";
import { SITIO } from "@/lib/sitio";

// Invitaciones al alta (lanzamiento cerrado). Mismo patrón que lib/admin/finanzas-base.ts: nada lanza,
// todo devuelve { ok: true, ... } o { ok: false, error } con un mensaje en castellano para mostrar tal cual.

export type Resultado<T = void> = ({ ok: true } & (T extends void ? object : { datos: T })) | { ok: false; error: string };

export type PlanInvitacion = "inicial" | "avanzado";
export type EstadoGuardado = "pendiente" | "usada" | "revocada";
export type EstadoInvitacion = "pendiente" | "usada" | "vencida" | "revocada";

export type Invitacion = {
  id: number;
  codigo: string; // 10 caracteres, sin guion
  plan: PlanInvitacion;
  marcas: number | null;
  reel: boolean;
  diasPrueba: number;
  email: string | null;
  vence: string; // ISO
  nota: string | null;
  creada: string; // ISO
  estado: EstadoGuardado;
  usadaEn: string | null;
  usadaPor: string | null;
  cuentaId: string | null;
  revocadaEn: string | null;
  ejemplo?: boolean;
};

export type NuevaInvitacion = {
  plan: PlanInvitacion;
  marcas: number | null;
  reel: boolean;
  email: string;
  diasValidez: number;
  diasPrueba: number;
  nota: string;
};

const FALTA_MIGRACION = "Falta aplicar la migración de invitaciones en la base";

const fallo = (e: unknown, accion: string): { ok: false; error: string } => {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied|insufficient|solo administra|no autorizad/i.test(m)) return { ok: false, error: `No tenés permiso para ${accion}: ingresá como administrador.` };
  if (/relation .* does not exist|schema cache|could not find|does not exist|column .* ajustes/i.test(m)) return { ok: false, error: `${FALTA_MIGRACION} (${accion}).` };
  if (/Falta configurar Supabase/.test(m)) return { ok: false, error: "Falta configurar la base de datos." };
  if (/fetch|network|Failed/i.test(m)) return { ok: false, error: `No hubo conexión con la base al intentar ${accion}. Probá de nuevo.` };
  return { ok: false, error: `No se pudo ${accion}${m ? `: ${m}` : "."}` };
};

type Respuesta<T> = { data: T | null; error: { message: string } | null };
function comprobar<T>(r: Respuesta<T>): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

// ── Funciones puras ────────────────────────────────────────────────────────────────────────────────
/** El estado que se muestra: una pendiente cuya fecha pasó se ve "vencida". */
export function estadoDeInvitacion(inv: Pick<Invitacion, "estado" | "vence">, ahora: Date | number = new Date()): EstadoInvitacion {
  if (inv.estado === "usada") return "usada";
  if (inv.estado === "revocada") return "revocada";
  const t = new Date(inv.vence).getTime();
  const a = typeof ahora === "number" ? ahora : ahora.getTime();
  return Number.isFinite(t) && t < a ? "vencida" : "pendiente";
}

/** "ABCDE12345" → "ABCDE-12345" (si ya viene con guion, lo respeta). */
export function formatearCodigo(codigo: string): string {
  const limpio = codigo.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return limpio.length === 10 ? `${limpio.slice(0, 5)}-${limpio.slice(5)}` : codigo;
}

export function enlaceDeInvitacion(codigo: string): string {
  return `${SITIO}/alta?inv=${codigo.replace(/[^A-Za-z0-9]/g, "")}`;
}

/** dd/mm en hora argentina. */
export function fechaCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const partes = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).formatToParts(d);
  const g = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  return `${g("day")}/${g("month")}`;
}

export function mensajeDeWhatsApp(inv: Pick<Invitacion, "vence">, enlace: string): string {
  return `¡Hola! Te invito a Posty, el sistema que arma el contenido de tus redes cada mes. Creá tu cuenta acá: ${enlace}. La invitación vence el ${fechaCorta(inv.vence)} y es para una sola cuenta.`;
}

export function enlaceDeWhatsApp(mensaje: string): string {
  return `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
}

/** Nombre del plan para mostrar (Constante / Imparable / Multimarcas). */
export function nombreDePlanInvitado(inv: Pick<Invitacion, "plan" | "marcas">): string {
  if (inv.marcas && inv.marcas > 1) return `Multimarcas · ${inv.marcas} marcas`;
  return inv.plan === "avanzado" ? "Imparable" : "Constante";
}

/** Valida el formulario; devuelve el mensaje de error o null si está bien. */
export function validarNueva(x: NuevaInvitacion): string | null {
  if (x.plan !== "inicial" && x.plan !== "avanzado") return "Elegí un plan.";
  if (x.marcas != null && !(Number.isInteger(x.marcas) && x.marcas >= 3 && x.marcas <= 10)) return "La cantidad de marcas va de 3 a 10.";
  if (![3, 7, 14, 30].includes(x.diasValidez)) return "Elegí cuánto dura la invitación: 3, 7, 14 o 30 días.";
  if (!Number.isInteger(x.diasPrueba) || x.diasPrueba < 0 || x.diasPrueba > 90) return "Los días de prueba van de 0 a 90.";
  const email = x.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Ese email no parece válido.";
  if (x.nota.length > 200) return "La nota puede tener hasta 200 letras.";
  return null;
}

// ── Lectura ────────────────────────────────────────────────────────────────────────────────────────
type F = Record<string, unknown>;
const aInvitacion = (x: F): Invitacion => ({
  id: Number(x.id),
  codigo: String(x.codigo ?? ""),
  plan: x.plan === "avanzado" ? "avanzado" : "inicial",
  marcas: x.marcas == null ? null : Number(x.marcas),
  reel: x.reel === true,
  diasPrueba: x.dias_prueba == null ? 0 : Number(x.dias_prueba),
  email: (x.email as string | null) ?? null,
  vence: String(x.vence),
  nota: (x.nota as string | null) ?? null,
  creada: String(x.creada),
  estado: x.estado === "usada" || x.estado === "revocada" ? x.estado : "pendiente",
  usadaEn: (x.usada_en as string | null) ?? null,
  usadaPor: (x.usada_por as string | null) ?? null,
  cuentaId: (x.cuenta_id as string | null) ?? null,
  revocadaEn: (x.revocada_en as string | null) ?? null,
});

/** `real = false` (demostración) o sin base → invitaciones de EJEMPLO (`ejemplo: true`). */
export async function listarInvitaciones(real = true): Promise<Resultado<Invitacion[]>> {
  if (!real || !hayBaseDeDatos) return { ok: true, datos: invitacionesDeEjemplo() };
  try {
    const r = await supabase().from("invitaciones").select("*").order("creada", { ascending: false }).limit(200);
    return { ok: true, datos: ((comprobar(r as Respuesta<F[]>) ?? []) as F[]).map(aInvitacion) };
  } catch (e) {
    return fallo(e, "leer las invitaciones");
  }
}

export async function leerRegistroAbierto(): Promise<Resultado<boolean>> {
  if (!hayBaseDeDatos) return { ok: true, datos: false };
  try {
    const r = await supabase().from("ajustes").select("registro_abierto").eq("id", 1).maybeSingle();
    const fila = comprobar(r as Respuesta<F>) as F | null;
    return { ok: true, datos: fila?.registro_abierto === true };
  } catch (e) {
    return fallo(e, "leer el interruptor de registro");
  }
}

export async function contarRegistrosSinCuenta(): Promise<Resultado<number>> {
  if (!hayBaseDeDatos) return { ok: true, datos: 0 };
  try {
    const r = await supabase().rpc("registros_sin_cuenta");
    return { ok: true, datos: Number(comprobar(r as Respuesta<unknown>) ?? 0) };
  } catch (e) {
    return fallo(e, "contar los registros sin cuenta");
  }
}

// ── Escritura ──────────────────────────────────────────────────────────────────────────────────────
async function llamar<T>(accion: string, f: () => PromiseLike<Respuesta<T>>): Promise<Resultado<T>> {
  if (!hayBaseDeDatos) return { ok: false, error: "Falta configurar la base de datos: en la demostración no se guarda." };
  try {
    return { ok: true, datos: comprobar(await f()) } as Resultado<T>;
  } catch (e) {
    return fallo(e, accion);
  }
}

/** Crea la invitación y devuelve el código formateado "XXXXX-XXXXX". */
export async function crearInvitacion(x: NuevaInvitacion): Promise<Resultado<string>> {
  const malo = validarNueva(x);
  if (malo) return { ok: false, error: malo };
  const r = await llamar<string>("crear la invitación", () =>
    supabase().rpc("crear_invitacion", {
      p_plan: x.plan,
      p_marcas: x.marcas,
      p_reel: x.reel,
      p_email: x.email.trim() || null,
      p_dias_validez: x.diasValidez,
      p_dias_prueba: x.diasPrueba,
      p_nota: x.nota.trim() || null,
    }) as unknown as PromiseLike<Respuesta<string>>,
  );
  if (r.ok && typeof r.datos !== "string") return { ok: false, error: "La base no devolvió el código de la invitación." };
  return r;
}

export async function revocarInvitacion(id: number): Promise<Resultado> {
  const r = await llamar<boolean>("revocar la invitación", () => supabase().rpc("revocar_invitacion", { p_id: id }) as unknown as PromiseLike<Respuesta<boolean>>);
  if (!r.ok) return r;
  return r.datos === false ? { ok: false, error: "La invitación ya no estaba pendiente: recargá la lista." } : { ok: true };
}

export async function fijarRegistroAbierto(abierto: boolean): Promise<Resultado> {
  const r = await llamar<unknown>("cambiar el registro", () => supabase().rpc("fijar_registro_abierto", { p_abierto: abierto }) as unknown as PromiseLike<Respuesta<unknown>>);
  return r.ok ? { ok: true } : r;
}

// ── Datos de ejemplo (demostración) ────────────────────────────────────────────────────────────────
export function invitacionesDeEjemplo(ahora = Date.now()): Invitacion[] {
  const dia = 86_400_000;
  const base = { diasPrueba: 30, reel: false, usadaEn: null, usadaPor: null, cuentaId: null, revocadaEn: null, ejemplo: true as const };
  return [
    { ...base, id: 4, codigo: "K7M2QX9PLA", plan: "avanzado", marcas: null, reel: true, email: null, nota: "Estudio Pérez (por WhatsApp)", vence: new Date(ahora + 6 * dia).toISOString(), creada: new Date(ahora - dia).toISOString(), estado: "pendiente" },
    { ...base, id: 3, codigo: "H4ZT8WN3RB", plan: "inicial", marcas: null, email: "ana@ejemplo.com", nota: null, vence: new Date(ahora + 2 * dia).toISOString(), creada: new Date(ahora - 5 * dia).toISOString(), estado: "pendiente" },
    { ...base, id: 2, codigo: "P9C5VD2EJF", plan: "avanzado", marcas: 4, reel: true, email: null, nota: "Agencia Norte", vence: new Date(ahora + 3 * dia).toISOString(), creada: new Date(ahora - 4 * dia).toISOString(), estado: "usada", usadaEn: new Date(ahora - 3 * dia).toISOString(), usadaPor: "contacto@agencianorte.com", cuentaId: "agencia-norte" },
    { ...base, id: 1, codigo: "M3X8TQ6YUN", plan: "inicial", marcas: null, email: null, nota: "Prueba vieja", vence: new Date(ahora - 10 * dia).toISOString(), creada: new Date(ahora - 24 * dia).toISOString(), estado: "pendiente" },
  ];
}
