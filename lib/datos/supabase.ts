import { supabase } from "@/lib/supabase/cliente";
import type { Estudio, Evento, Pieza } from "@/lib/tipos";
import type { Repositorio } from "./repositorio";

// Implementación con Supabase. Lo que cada persona ve y cambia lo decide la seguridad por fila
// de la base (supabase/migrations): acá no se filtra por cuenta, se pide todo lo que la base deje ver.

interface FilaCuenta {
  id: string;
  slug: string;
  plan: Estudio["plan"];
  estado: "prueba" | "activa" | "suspendida";
  perfil: Omit<Estudio, "id" | "slug" | "plan" | "estado">;
}

export const aEstudio = (c: FilaCuenta): Estudio => ({
  ...c.perfil,
  id: c.id,
  slug: c.slug,
  plan: c.plan,
  // "prueba" se conserva: el panel avisa que reels y fondos con IA esperan a que la cuenta se active.
  estado: c.estado === "suspendida" || c.estado === "prueba" ? c.estado : "activa",
});

export function aPerfil(e: Estudio): FilaCuenta["perfil"] {
  const perfil: Partial<Estudio> = { ...e };
  delete perfil.id;
  delete perfil.slug;
  delete perfil.plan;
  delete perfil.estado;
  return perfil as FilaCuenta["perfil"];
}

export const aPieza = (f: Record<string, unknown>): Pieza => ({
  id: f.id as string,
  estudioId: f.cuenta_id as string,
  formato: f.formato as Pieza["formato"],
  area: f.area as string,
  tema: f.tema as string,
  fecha: f.fecha as string,
  hora: f.hora as string,
  estado: f.estado as Pieza["estado"],
  comentario: (f.comentario as string | null) ?? undefined,
  version: f.version as number,
  actualizada: f.actualizada as string,
  contenido: f.contenido as Pieza["contenido"],
});

function aEvento(f: Record<string, unknown>): Evento {
  return {
    id: f.id as string,
    estudioId: f.cuenta_id as string,
    piezaId: f.pieza_id as string,
    tema: f.tema as string,
    formato: f.formato as Evento["formato"],
    accion: f.accion as Evento["accion"],
    detalle: (f.detalle as string | null) ?? undefined,
    fecha: f.fecha as string,
  };
}

function comprobar<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export const repositorioSupabase: Repositorio = {
  async listarEstudios() {
    const filas = comprobar(await supabase().from("cuentas").select("id, slug, plan, estado, perfil").order("creada"));
    return (filas as FilaCuenta[]).map(aEstudio);
  },
  async guardarEstudio(estudio) {
    // El estado solo viaja si el estudio lo trae: la base lo protege (solo la administración lo cambia) y
    // una cuenta nueva nace en "prueba", así que mandar "activa" por defecto sería rechazado.
    const cambios = {
      perfil: aPerfil(estudio),
      plan: estudio.plan,
      ...(estudio.estado ? { estado: estudio.estado } : {}),
    };
    const actualizadas = comprobar(
      await supabase().from("cuentas").update(cambios).eq("id", estudio.id).select("id"),
    );
    if ((actualizadas as unknown[]).length > 0) return;
    // No existía: la crea una función de la base que la deja a nombre de quien está ingresado.
    comprobar(
      await supabase().rpc("crear_cuenta", { p_slug: estudio.id, p_plan: estudio.plan, p_perfil: cambios.perfil }),
    );
  },
  async listarPiezas() {
    const filas = comprobar(await supabase().from("piezas").select("*").order("fecha"));
    return (filas as Record<string, unknown>[]).map(aPieza);
  },
  async guardarPieza(p) {
    comprobar(
      await supabase().from("piezas").upsert({
        id: p.id,
        cuenta_id: p.estudioId,
        formato: p.formato,
        area: p.area,
        tema: p.tema,
        fecha: p.fecha,
        hora: p.hora,
        estado: p.estado,
        comentario: p.comentario ?? null,
        version: p.version,
        actualizada: p.actualizada,
        contenido: p.contenido,
      }),
    );
  },
  async eliminarPieza(id) {
    comprobar(await supabase().from("piezas").delete().eq("id", id));
  },
  async listarHistorial() {
    const filas = comprobar(await supabase().from("eventos").select("*").order("fecha"));
    return (filas as Record<string, unknown>[]).map(aEvento);
  },
  async registrarEvento(e) {
    comprobar(
      await supabase().from("eventos").insert({
        id: e.id,
        cuenta_id: e.estudioId,
        pieza_id: e.piezaId,
        tema: e.tema,
        formato: e.formato,
        accion: e.accion,
        detalle: e.detalle ?? null,
        fecha: e.fecha,
      }),
    );
  },
  async eliminarEstudio(id) {
    // Las piezas, el historial y la memoria se borran en cascada.
    comprobar(await supabase().from("cuentas").delete().eq("id", id));
  },
  async agregarMarca(origenId, marca) {
    // La base copia plan, marcas contratadas, reel y prueba de la cuenta de origen y controla el cupo.
    const slug = comprobar(
      await supabase().rpc("agregar_marca", { p_cuenta_origen: origenId, p_slug: marca.slug, p_perfil: aPerfil(marca) }),
    );
    return slug as string;
  },
  async marcarActividad(cuentaId) {
    try {
      await supabase().rpc("marcar_actividad", { p_cuenta: cuentaId });
    } catch {
      // Es solo un registro: no debe romper nada.
    }
  },
  async restaurar() {
    // Restaurar los datos de ejemplo no existe contra la base real.
  },
};
