import { hayBaseDeDatos, supabase } from "@/lib/supabase/cliente";
import type { Recuerdo } from "@/lib/memoria";
import type { Estudio, Pieza } from "@/lib/tipos";
import type { RespuestaAjuste } from "./ajustar";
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
  if (!respuesta.ok) throw new Error(error);
  return respuesta.json();
}

export function pedirContenido(estudio: Estudio, datos: Omit<Solicitud, "estudio">): Promise<Resultado> {
  return enviar("/api/generar", { ...datos, estudio: perfilDe(estudio) }, "Uy, algo falló. Probá de nuevo.");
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

export function pedirPropuesta(estudio: Estudio, datos: Omit<PedidoPropuesta, "estudio">): Promise<RespuestaPropuesta> {
  return enviar(
    "/api/planificar",
    { ...datos, estudio: perfilDe(estudio) },
    "No pudimos armar la propuesta. Probá de nuevo en un momento.",
  );
}

export async function consultarIA(): Promise<boolean> {
  try {
    return Boolean((await enviar<{ ia: boolean }>("/api/generar", { consulta: "estado" }, "")).ia);
  } catch {
    return false;
  }
}
