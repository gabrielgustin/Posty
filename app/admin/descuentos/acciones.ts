"use server";

import { revalidatePath } from "next/cache";
import { haySesionAdmin } from "@/lib/admin/sesion";
import { normalizarCodigo } from "@/lib/mp/descuento";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

// Códigos de descuento: solo con sesión de /admin y con la clave secreta (las tablas no tienen acceso desde el navegador).
export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string } | null;

async function permitido(): Promise<string | null> {
  if (!(await haySesionAdmin())) return "Tu sesión de administración venció. Volvé a ingresar.";
  if (!hayClaveSecreta) return "Falta configurar SUPABASE_SECRET_KEY en el servidor.";
  return null;
}

const entero = (v: FormDataEntryValue | null) => (/^\d+$/.test(String(v ?? "").trim()) ? Number(String(v).trim()) : NaN);

export async function crearDescuento(_anterior: Resultado, datos: FormData): Promise<Resultado> {
  const error = await permitido();
  if (error) return { ok: false, error };

  const codigo = normalizarCodigo(String(datos.get("codigo") ?? ""));
  const porcentaje = entero(datos.get("porcentaje"));
  const meses = entero(datos.get("meses"));
  const usosTexto = String(datos.get("usos") ?? "").trim();
  const usos = usosTexto ? entero(datos.get("usos")) : null;
  const vence = String(datos.get("vence") ?? "").trim() || null;
  const nota = String(datos.get("nota") ?? "").trim().slice(0, 120) || null;

  if (codigo.length < 3) return { ok: false, error: "El código necesita al menos 3 letras o números." };
  if (!(porcentaje >= 1 && porcentaje <= 90)) return { ok: false, error: "El descuento va de 1% a 90%." };
  if (!(meses >= 1 && meses <= 24)) return { ok: false, error: "Los meses van de 1 a 24." };
  if (usos !== null && !(usos >= 1)) return { ok: false, error: "La cantidad de usos tiene que ser 1 o más (o dejarla vacía)." };
  if (vence && !/^\d{4}-\d{2}-\d{2}$/.test(vence)) return { ok: false, error: "La fecha de vencimiento no es válida." };

  const g = await supabaseServidor().from("descuentos").insert({ codigo, porcentaje, meses, usos_max: usos, vence, nota });
  if (g.error) return { ok: false, error: g.error.code === "23505" ? "Ya existe un código igual." : "No pudimos crear el código. Probá de nuevo." };
  revalidatePath("/admin/descuentos");
  return { ok: true, mensaje: `Código ${codigo} creado.` };
}

export async function alternarDescuento(id: number, activo: boolean): Promise<void> {
  if (await permitido()) return;
  await supabaseServidor().from("descuentos").update({ activo }).eq("id", id);
  revalidatePath("/admin/descuentos");
}

// Borrar un código no toca las suscripciones que ya lo usaron: conservan su precio y su fecha de vuelta al precio completo.
export async function eliminarDescuento(id: number): Promise<void> {
  if (await permitido()) return;
  await supabaseServidor().from("descuentos").delete().eq("id", id);
  revalidatePath("/admin/descuentos");
}
