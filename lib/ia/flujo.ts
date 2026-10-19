import { anotarError } from "./errores";
import type { Avance } from "./openrouter";

// Respuesta en flujo (una línea de JSON por novedad) para los trabajos largos de la IA: la pantalla ve
// cuánto lleva escrito y sabe si el servidor sigue trabajando o se cortó.
//   {"e":"p","etapa":"redactando","tokens":412}   avance
//   {"e":"latido"}                                  sigue vivo (cada pocos segundos)
//   {"e":"fin","r":{...}}                           resultado
//   {"e":"error","mensaje":"..."}                   falló
const LATIDO_MS = 4000;

export function respuestaEnFlujo<T>(trabajo: (avisar: (avance: Avance) => void) => Promise<T>): Response {
  const codificador = new TextEncoder();
  const flujo = new ReadableStream<Uint8Array>({
    async start(control) {
      const enviar = (dato: unknown) => {
        try {
          control.enqueue(codificador.encode(JSON.stringify(dato) + "\n"));
        } catch {
          // La pantalla ya se fue: no hay a quién avisar.
        }
      };
      enviar({ e: "inicio" });
      const latido = setInterval(() => enviar({ e: "latido" }), LATIDO_MS);
      try {
        const r = await trabajo((a) => enviar({ e: "p", etapa: a.etapa, tokens: a.tokens }));
        enviar({ e: "fin", r });
      } catch (error) {
        anotarError(error);
        console.error("[flujo]", error);
        enviar({ e: "error", mensaje: "No pudimos terminar. Probá de nuevo en un momento." });
      } finally {
        clearInterval(latido);
        control.close();
      }
    },
  });
  return new Response(flujo, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
