import { supabase } from "@/lib/supabase/cliente";
import type { PlanElegido } from "@/lib/alta";

// Invitaciones del lanzamiento cerrado. La base decide plan, marcas y reel; acá solo se valida el
// código para mostrarle a la persona lo que incluye y se traducen los errores a mensajes claros.

export type EstadoInvitacion = "valida" | "vencida" | "usada" | "invalida" | "pausa" | "no-disponible";

export interface Invitacion {
  estado: EstadoInvitacion;
  plan?: PlanElegido;
  marcas?: number;
  reel?: boolean;
  diasPrueba?: number;
  emailFijo?: string;
  registroAbierto?: boolean;
}

export const MENSAJE_NO_DISPONIBLE = "El alta no está disponible por ahora. Probá de nuevo en unos minutos.";

// Mayúsculas, sin espacios ni guiones: "k7qmp-3xr9t" -> "K7QMP3XR9T".
export const normalizarCodigo = (texto: string) => texto.toUpperCase().replace(/[^A-Z0-9]/g, "");

// "K7QMP3XR9T" -> "K7QMP-3XR9T" (si está incompleto, formatea lo que haya).
export function formatearCodigo(texto: string) {
  const c = normalizarCodigo(texto).slice(0, 10);
  return c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c;
}

export const codigoCompleto = (texto: string) => normalizarCodigo(texto).length === 10;

function planDe(valor: unknown): PlanElegido | undefined {
  const v = String(valor ?? "").toLowerCase();
  if (v === "inicial" || v === "constante") return "inicial";
  if (v === "avanzado" || v === "imparable") return "avanzado";
  if (["multimarcas", "community-manager", "agencia", "cm"].includes(v)) return "community-manager";
  return undefined;
}

// ¿Está abierto el registro (sin invitación)? Ante cualquier duda responde que no: lo seguro es no dejar entrar.
export async function registroEstaAbierto(): Promise<boolean> {
  try {
    const { data, error } = await supabase().rpc("registro_esta_abierto");
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function validarInvitacion(codigo: string): Promise<Invitacion> {
  const c = normalizarCodigo(codigo);
  if (!c) return { estado: "invalida" };
  try {
    const { data, error } = await supabase().rpc("validar_invitacion", { p_codigo: c });
    if (error || !data || typeof data !== "object") return { estado: "no-disponible" };
    const d = data as Record<string, unknown>;
    const estado = d.estado;
    if (estado !== "valida" && estado !== "vencida" && estado !== "usada" && estado !== "invalida" && estado !== "pausa")
      return { estado: "no-disponible" };
    const base: Invitacion = { estado, registroAbierto: d.registro_abierto === true };
    if (estado !== "valida") return base;
    const plan = planDe(d.plan);
    if (!plan) return { estado: "no-disponible" };
    const marcas = Number(d.marcas);
    return {
      ...base,
      plan,
      marcas: Number.isFinite(marcas) && marcas > 0 ? marcas : undefined,
      reel: d.reel === true,
      diasPrueba: Number.isFinite(Number(d.dias_prueba)) ? Number(d.dias_prueba) : undefined,
      emailFijo: typeof d.email_fijo === "string" && d.email_fijo ? d.email_fijo : undefined,
    };
  } catch {
    return { estado: "no-disponible" };
  }
}

// Texto para cada situación. Sin código (o vacío) es la pantalla de lanzamiento cerrado.
export function mensajeDeEstado(estado: EstadoInvitacion | "sin-codigo"): string {
  switch (estado) {
    case "sin-codigo":
      return "Posty está en lanzamiento cerrado. Para crear tu cuenta necesitás una invitación.";
    case "vencida":
      return "Esta invitación venció. Pedí una nueva a quien te la mandó.";
    case "usada":
      return "Esta invitación ya se usó. Si ya creaste tu cuenta, ingresá desde Iniciar sesión.";
    case "invalida":
      return "Ese código no es válido. Revisá que esté completo.";
    case "pausa":
      return "Probaste muchas veces. Esperá unos minutos.";
    case "no-disponible":
      return MENSAJE_NO_DISPONIBLE;
    default:
      return "";
  }
}

export const DIRECCION_EN_USO = "Esa dirección ya está en uso";

// Errores de crear_cuenta (vienen con el texto de la base) a mensajes para la persona.
export function mensajeDeErrorAlta(error: unknown): string {
  const texto = error instanceof Error ? error.message : String(error ?? "");
  if (texto.includes("Necesitás una invitación")) return mensajeDeEstado("sin-codigo");
  if (texto.includes("Esta invitación ya se usó")) return mensajeDeEstado("usada");
  if (texto.includes("La invitación venció")) return mensajeDeEstado("vencida");
  if (texto.includes("Esta invitación es para otro email"))
    return "Esta invitación es para otro email. Usá el mismo email al que te la mandaron.";
  if (texto.includes("Código de invitación no válido")) return mensajeDeEstado("invalida");
  return "";
}

export const esDireccionEnUso = (error: unknown) =>
  (error instanceof Error ? error.message : String(error ?? "")).includes(DIRECCION_EN_USO);
