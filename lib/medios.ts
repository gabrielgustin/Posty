import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";
import type { Formato } from "@/lib/tipos";

// Llamadas desde el navegador a las rutas de imágenes y fotos con IA. El servidor comprueba la sesión,
// que la cuenta sea de esta persona y los topes del mes.

async function cabeceras() {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (hayBaseDeDatos) {
    const { data } = await supabase().auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  return headers;
}

async function post<T>(ruta: string, cuerpo: unknown): Promise<{ ok: boolean; estado: number; dato: T & { error?: string } }> {
  const r = await fetch(ruta, { method: "POST", headers: await cabeceras(), body: JSON.stringify(cuerpo) });
  return { ok: r.ok, estado: r.status, dato: (await r.json().catch(() => ({}))) as T & { error?: string } };
}

// Qué puede hacer el servidor hoy: texto con IA y/o imágenes y video.
export async function consultarCapacidades(): Promise<{ ia: boolean; medios: boolean }> {
  try {
    const { dato } = await post<{ ia?: boolean; medios?: boolean }>("/api/generar", { consulta: "estado" });
    return { ia: Boolean(dato.ia), medios: Boolean(dato.medios) };
  } catch {
    return { ia: false, medios: false };
  }
}

export async function describirFotoIA(cuentaId: string, url: string): Promise<string> {
  if (!url.startsWith("https://")) return "";
  try {
    const r = await post<{ descripcion?: string }>("/api/fotos", { accion: "describir", cuentaId, url });
    return r.ok ? (r.dato.descripcion ?? "") : "";
  } catch {
    return "";
  }
}

// Ids de las fotos, de la más a la menos cercana al tema. Si algo falla, devuelve null y la pantalla
// sigue con su reparto normal.
export async function ordenarFotosIA(
  cuentaId: string,
  tema: string,
  fotos: { id: string; descripcion: string }[],
): Promise<string[] | null> {
  try {
    const r = await post<{ orden?: string[] }>("/api/fotos", { accion: "elegir", cuentaId, tema, fotos });
    return r.ok && Array.isArray(r.dato.orden) ? r.dato.orden : null;
  } catch {
    return null;
  }
}

export type TipoMedio = "imagen" | "edicion" | "video";

export interface PedidoMedio {
  cuentaId: string;
  tipo: TipoMedio;
  tema: string;
  formato: Formato;
  rubro: string;
  colores: { primario: string; fondo: string; acento: string; secundario: string };
  // Foto a mejorar (edición) o imagen a animar (video).
  url?: string;
  segundos?: 5 | 10;
}

export type ResultadoMedio =
  | { ok: true; url: string }
  | { ok: false; motivo: "rechazada" | "tope" | "fallo"; aviso: string };

const ESPERA_MAXIMA = { imagen: 180_000, edicion: 180_000, video: 480_000 };
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Pide el medio y espera a que esté listo. `alAvanzar` avisa en qué etapa va.
export async function generarMedio(
  pedido: PedidoMedio,
  alAvanzar?: (etapa: "esperando" | "armando") => void,
): Promise<ResultadoMedio> {
  try {
    const { tipo, ...resto } = pedido;
    const creado = await post<{ trabajo?: unknown }>("/api/medios", { accion: "crear", tipo, ...resto });
    if (!creado.ok) {
      return { ok: false, motivo: creado.estado === 429 ? "tope" : "fallo", aviso: creado.dato.error ?? "No pudimos crear la imagen." };
    }
    const limite = Date.now() + ESPERA_MAXIMA[tipo];
    while (Date.now() < limite) {
      await pausa(4000);
      const r = await post<{ estado?: string; url?: string; aviso?: string }>("/api/medios", {
        accion: "estado",
        cuentaId: pedido.cuentaId,
        trabajo: creado.dato.trabajo,
      });
      if (!r.ok) return { ok: false, motivo: "fallo", aviso: r.dato.error ?? "No pudimos consultar la imagen." };
      if (r.dato.estado === "listo" && r.dato.url) return { ok: true, url: r.dato.url };
      if (r.dato.estado === "rechazada") return { ok: false, motivo: "rechazada", aviso: r.dato.aviso ?? "" };
      if (r.dato.estado === "fallo") return { ok: false, motivo: "fallo", aviso: r.dato.aviso ?? "No se pudo crear." };
      alAvanzar?.(r.dato.estado === "esperando" ? "esperando" : "armando");
    }
    return { ok: false, motivo: "fallo", aviso: "Tardó demasiado. Probá de nuevo en un rato." };
  } catch {
    return { ok: false, motivo: "fallo", aviso: "Se cortó la conexión. Probá de nuevo." };
  }
}
