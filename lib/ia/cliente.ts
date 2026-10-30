import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";
import type { Recuerdo } from "@/lib/memoria";
import type { Estudio, Pieza } from "@/lib/tipos";
import type { RespuestaAjuste } from "./ajustar";
import type { PropuestasSitio } from "./sitio/extraer";
import type { PedidoPropuesta, RespuestaPropuesta } from "./planificar";
import { perfilDe, type Borrador, type Mensaje, type Respuesta, type Resultado, type Solicitud } from "./tipos";

// Llamadas desde el navegador al generador, que corre en el servidor.
async function enviar<T>(ruta: string, cuerpo: unknown, error: string): Promise<T> {
  // Con sesión, el servidor comprueba que la cuenta sea de esta persona y le aplica el tope del plan.
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (hayBaseDeDatos) {
    const { data } = await supabase().auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const respuesta = await fetch(ruta, {
    method: "POST",
    headers,
    body: JSON.stringify(cuerpo),
  });
  if (!respuesta.ok) {
    // Los rechazos por tope, ritmo, tamaño o plan traen un mensaje claro para la persona.
    const detalle = (await respuesta.json().catch(() => null)) as { error?: string } | null;
    throw new Error([403, 413, 429].includes(respuesta.status) && detalle?.error ? detalle.error : error);
  }
  return respuesta.json();
}

// Lo que la IA va avanzando: etapa y tokens escritos (aproximado), y los segundos desde que se pidió.
export interface AvanceIA {
  etapa: string;
  tokens: number;
  segundos: number;
}

const SIN_NOTICIAS_MS = 25_000; // el servidor avisa cada pocos segundos que sigue vivo
const ESPERA_TOTAL_MS = 100_000;

// Igual que `enviar`, pero pidiendo la respuesta en flujo: avisa cuánto lleva escrito la IA y corta con un
// mensaje claro si el servidor deja de dar señales o tarda demasiado.
async function enviarConProgreso<T>(
  ruta: string,
  cuerpo: unknown,
  alAvanzar: (avance: AvanceIA) => void,
  error: string,
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (hayBaseDeDatos) {
    const { data } = await supabase().auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const inicio = Date.now();
  const control = new AbortController();
  let motivo = "";
  let ultimaNoticia = Date.now();
  const vigilante = setInterval(() => {
    if (Date.now() - ultimaNoticia > SIN_NOTICIAS_MS) motivo = "La conexión con la IA se cortó. Probá de nuevo.";
    else if (Date.now() - inicio > ESPERA_TOTAL_MS) motivo = "La IA tardó demasiado en responder. Probá de nuevo.";
    if (motivo) control.abort();
  }, 1000);
  let etapa = "conectando";
  let tokens = 0;
  const avisar = () => alAvanzar({ etapa, tokens, segundos: Math.round((Date.now() - inicio) / 1000) });
  const reloj = setInterval(avisar, 1000);

  try {
    const respuesta = await fetch(ruta, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...(cuerpo as object), progreso: true }),
      signal: control.signal,
    });
    if (!respuesta.ok) {
      const detalle = (await respuesta.json().catch(() => null)) as { error?: string } | null;
      // Sin mensaje del servidor se agrega el código, para poder ubicar el problema.
      throw new Error(detalle?.error || `${error} (código ${respuesta.status})`);
    }
    if (!(respuesta.headers.get("content-type") ?? "").includes("ndjson") || !respuesta.body) {
      return (await respuesta.json()) as T;
    }
    const lector = respuesta.body.getReader();
    const decodificador = new TextDecoder();
    let resto = "";
    // Si el vigilante corta, la lectura se abandona aunque el navegador no la interrumpa por sí solo.
    const cortada = new Promise<never>((_, rechazar) =>
      control.signal.addEventListener("abort", () => {
        void lector.cancel().catch(() => {});
        rechazar(new Error(motivo));
      }),
    );
    cortada.catch(() => {});
    for (;;) {
      const { done, value } = await Promise.race([lector.read(), cortada]);
      if (done) break;
      ultimaNoticia = Date.now();
      resto += decodificador.decode(value, { stream: true });
      const lineas = resto.split("\n");
      resto = lineas.pop() ?? "";
      for (const linea of lineas) {
        if (!linea.trim()) continue;
        const evento = JSON.parse(linea) as { e: string; etapa?: string; tokens?: number; r?: T; mensaje?: string };
        if (evento.e === "p") {
          etapa = evento.etapa ?? etapa;
          tokens = evento.tokens ?? tokens;
          avisar();
        } else if (evento.e === "fin") {
          return evento.r as T;
        } else if (evento.e === "error") {
          throw new Error(evento.mensaje || error);
        }
      }
    }
    throw new Error(`${error} (el servidor cortó la respuesta antes de terminar)`);
  } catch (e) {
    if (motivo) throw new Error(motivo);
    throw e instanceof Error ? e : new Error(error);
  } finally {
    clearInterval(vigilante);
    clearInterval(reloj);
  }
}

export function pedirContenido(
  estudio: Estudio,
  datos: Omit<Solicitud, "estudio">,
  alAvanzar?: (avance: AvanceIA) => void,
): Promise<Resultado> {
  const cuerpo = { ...datos, estudio: perfilDe(estudio) };
  const error = "Uy, algo falló. Probá de nuevo.";
  return alAvanzar ? enviarConProgreso("/api/generar", cuerpo, alAvanzar, error) : enviar("/api/generar", cuerpo, error);
}

// "¿Querés cambiar algo?": devuelve un patch para previsualizar o una aclaración. No guarda nada.
export function pedirAjuste(estudio: Estudio, pieza: Pieza, pedido: string): Promise<RespuestaAjuste> {
  const { id, formato, area, tema, contenido } = pieza;
  return enviar(
    "/api/ajustar",
    {
      estudio: { ...perfilDe(estudio), colores: estudio.colores, tipografia: estudio.tipografia },
      pieza: { id, formato, area, tema, contenido },
      pedido,
    },
    "Uy, algo falló. Probá de nuevo.",
  );
}

export function conversarCon(
  estudio: Estudio,
  mensajes: Mensaje[],
  borrador: Borrador | null,
  memoria: Recuerdo[],
): Promise<Respuesta> {
  return enviar(
    "/api/conversar",
    { estudio: perfilDe(estudio), mensajes, borrador, memoria },
    "Uy, algo falló. Probá de nuevo en un momento.",
  );
}

export function pedirPropuesta(
  estudio: Estudio,
  datos: Omit<PedidoPropuesta, "estudio">,
  alAvanzar?: (avance: AvanceIA) => void,
): Promise<RespuestaPropuesta> {
  const cuerpo = { ...datos, estudio: perfilDe(estudio) };
  const error = "No pudimos armar la propuesta. Probá de nuevo en un momento.";
  return alAvanzar ? enviarConProgreso("/api/planificar", cuerpo, alAvanzar, error) : enviar("/api/planificar", cuerpo, error);
}

export async function consultarIA(): Promise<boolean> {
  try {
    return Boolean((await enviar<{ ia: boolean }>("/api/generar", { consulta: "estado" }, "")).ia);
  } catch {
    return false;
  }
}

// «Leer mi sitio»: el servidor lee la web guardada en el perfil y devuelve propuestas (sin demo = con sesión). No guarda nada.
export async function leerMiSitio(
  cuentaId: string,
): Promise<{ ok: true; propuestas: PropuestasSitio; demo?: boolean } | { ok: false; error: string }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    if (hayBaseDeDatos) {
      const { data } = await supabase().auth.getSession();
      if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
    }
    const r = await fetch("/api/sitio", { method: "POST", headers, body: JSON.stringify({ cuentaId, esMiSitio: true }) });
    const d = (await r.json().catch(() => null)) as { propuestas?: PropuestasSitio; demo?: boolean; error?: string } | null;
    if (r.ok && d?.propuestas) return { ok: true, propuestas: d.propuestas, ...(d.demo ? { demo: true } : {}) };
    return { ok: false, error: d?.error || "No pudimos leer tu sitio. Probá de nuevo en un rato." };
  } catch {
    return { ok: false, error: "No pudimos leer tu sitio. Revisá tu conexión y probá de nuevo." };
  }
}
