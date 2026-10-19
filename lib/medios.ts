import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";

// Llamadas desde el navegador a las rutas de fotos y video con IA. El servidor comprueba la sesión,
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

// Qué puede hacer el servidor hoy: texto con IA y/o video del reel.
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

export interface PedidoVideo {
  cuentaId: string;
  tema: string;
  // Imagen a animar: una foto de la marca (dirección pública) o su fondo armado en el navegador (data URL).
  url: string;
  segundos?: 5 | 10;
}

export type ResultadoVideo = { ok: true; url: string } | { ok: false; motivo: "tope" | "fallo"; aviso: string };

const ESPERA_MAXIMA = 480_000;

// 429: se llegó al tope del mes. Los demás rechazos (403 plan o cuenta en prueba, 413 imagen muy grande)
// traen su mensaje en `error`; si el servidor no lo manda, se arma uno según el código.
const motivoDeVideo = (estado: number): "tope" | "fallo" => (estado === 429 ? "tope" : "fallo");
export function avisoDeEstado(estado: number, porDefecto: string) {
  if (estado === 413) return "La imagen es demasiado grande. Probá con otra más chica.";
  if (estado === 429) return "Vas muy rápido o llegaste al tope de este mes. Probá de nuevo en un rato.";
  if (estado === 403) return "Esto todavía no está habilitado en tu cuenta.";
  return porDefecto;
}
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Pide el clip y espera a que esté listo. `alAvanzar` avisa en qué etapa va.
export async function generarVideo(
  pedido: PedidoVideo,
  alAvanzar?: (etapa: "esperando" | "armando") => void,
): Promise<ResultadoVideo> {
  try {
    const creado = await post<{ trabajo?: unknown }>("/api/medios", { accion: "crear", ...pedido });
    if (!creado.ok) {
      return { ok: false, motivo: motivoDeVideo(creado.estado), aviso: creado.dato.error ?? avisoDeEstado(creado.estado, "No pudimos pedir el video.") };
    }
    const limite = Date.now() + ESPERA_MAXIMA;
    while (Date.now() < limite) {
      await pausa(4000);
      const r = await post<{ estado?: string; url?: string; aviso?: string }>("/api/medios", {
        accion: "estado",
        cuentaId: pedido.cuentaId,
        trabajo: creado.dato.trabajo,
      });
      if (!r.ok) return { ok: false, motivo: "fallo", aviso: r.dato.error ?? avisoDeEstado(r.estado, "No pudimos consultar el video.") };
      if (r.dato.estado === "listo" && r.dato.url) return { ok: true, url: r.dato.url };
      if (r.dato.estado === "fallo") return { ok: false, motivo: "fallo", aviso: r.dato.aviso ?? "No se pudo crear." };
      alAvanzar?.(r.dato.estado === "esperando" ? "esperando" : "armando");
    }
    return { ok: false, motivo: "fallo", aviso: "Tardó demasiado. Probá de nuevo en un rato." };
  } catch {
    return { ok: false, motivo: "fallo", aviso: "Se cortó la conexión. Probá de nuevo." };
  }
}

export interface PedidoFondoIA {
  cuentaId: string;
  formato: "post" | "carrusel" | "historia" | "reel";
  descripcion: string;
  marca: { rubro: string; colores: string[] };
  cuadrado?: boolean;
}

export interface FondoIA {
  src: string;
  semilla: number;
  prompt: string;
  tono: "claro" | "oscuro" | "mixto";
  usados: number;
  tope: number;
  intentosRestantes: number;
}

export type ResultadoFondoIA =
  | { ok: true; fondo: FondoIA }
  | { ok: false; motivo: "tope" | "no-disponible" | "fallo"; aviso: string };

// Pide un fondo de portada con IA (plan Imparable). El servidor arma el prompt: acá solo viaja la descripción.
export async function crearFondoIA(
  cuentaId: string,
  piezaId: string,
  formato: PedidoFondoIA["formato"],
  descripcion: string,
  marca: PedidoFondoIA["marca"] = { rubro: "", colores: [] },
): Promise<ResultadoFondoIA> {
  try {
    // La marca (rubro y colores) la toma el servidor del perfil guardado: acá ya no viaja.
    void marca;
    const r = await post<Partial<FondoIA> & { aviso?: string }>("/api/fondos", { cuentaId, piezaId, formato, descripcion });
    if (r.ok && r.dato.src) return { ok: true, fondo: r.dato as FondoIA };
    const aviso = r.dato.error ?? r.dato.aviso ?? avisoDeEstado(r.estado, "No pudimos armar el fondo.");
    // 403 (plan o cuenta en prueba) y 503 (sin conexión con el servicio): no se insiste con más fondos.
    const motivo = r.estado === 429 ? "tope" : r.estado === 503 || r.estado === 403 ? "no-disponible" : "fallo";
    return { ok: false, motivo, aviso };
  } catch {
    return { ok: false, motivo: "fallo", aviso: "No pudimos conectar. Probá de nuevo." };
  }
}
