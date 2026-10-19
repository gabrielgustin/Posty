import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";
import { repositorioLocal } from "./local";
import type { Repositorio } from "./repositorio";
import { repositorioSupabase } from "./supabase";

// Quién guarda los datos, según haya una sesión de Supabase:
// - con sesión (una persona que ingresó con su email): la base de datos real;
// - sin sesión, o sin base configurada: los datos locales de demostración (la demo pública).
async function elegir(): Promise<Repositorio> {
  if (!hayBaseDeDatos) return repositorioLocal;
  const { data } = await supabase().auth.getSession();
  return data.session ? repositorioSupabase : repositorioLocal;
}

// ¿Se está trabajando sobre una cuenta real (con sesión) o sobre la demostración local?
export async function usaCuentaReal(): Promise<boolean> {
  return (await elegir()) === repositorioSupabase;
}

export const repositorio: Repositorio = {
  listarEstudios: async () => (await elegir()).listarEstudios(),
  guardarEstudio: async (e) => (await elegir()).guardarEstudio(e),
  listarPiezas: async () => (await elegir()).listarPiezas(),
  guardarPieza: async (p) => (await elegir()).guardarPieza(p),
  eliminarPieza: async (id) => (await elegir()).eliminarPieza(id),
  listarHistorial: async () => (await elegir()).listarHistorial(),
  registrarEvento: async (e) => (await elegir()).registrarEvento(e),
  eliminarEstudio: async (id) => (await elegir()).eliminarEstudio(id),
  restaurar: async () => (await elegir()).restaurar(),
  agregarMarca: async (origenId, marca) => (await elegir()).agregarMarca(origenId, marca),
  marcarActividad: async (cuentaId) => (await elegir()).marcarActividad(cuentaId),
};
export type { Repositorio };
