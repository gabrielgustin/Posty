// Lectura del cuerpo de un pedido con tope de tamaño. Se mira el largo que declara el navegador (para
// cortar rápido) y, sobre todo, el largo real mientras se lee: un content-length mentiroso o ausente no
// deja pasar un cuerpo gigante. Solo corre en el servidor.

export const KB = 1024;
export const MB = 1024 * 1024;

// Tope de cada ruta. Un uso normal queda lejos: generar/ajustar mandan un perfil y una pieza; planificar,
// unas 40 ideas; conversar puede llevar hasta 6 imágenes guía de ≈ 0,6 MB; medios, una imagen embebida.
export const LIMITES = {
  generar: 64 * KB,
  ajustar: 64 * KB,
  fotos: 64 * KB,
  planificar: 128 * KB,
  conversar: 3.5 * MB,
  medios: 3.2 * MB,
  fondos: 8 * KB,
  sitio: 4 * KB,
} as const;

export type LecturaJSON = { ok: true; dato: unknown } | { ok: false; respuesta: Response };

const rechazo = (estado: number, error: string): LecturaJSON => ({
  ok: false,
  respuesta: Response.json({ error }, { status: estado }),
});

export const MENSAJE_413 = "Lo que mandaste es demasiado grande. Probá con menos contenido o con imágenes más chicas.";

export async function leerJSON(request: Request, maxBytes: number): Promise<LecturaJSON> {
  const declarado = Number(request.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > maxBytes) return rechazo(413, MENSAJE_413);

  let texto: string;
  if (!request.body) {
    texto = "";
  } else {
    const lector = request.body.getReader();
    const partes: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void lector.cancel().catch(() => {});
        return rechazo(413, MENSAJE_413);
      }
      partes.push(value);
    }
    const junto = new Uint8Array(total);
    let desde = 0;
    for (const parte of partes) {
      junto.set(parte, desde);
      desde += parte.byteLength;
    }
    texto = new TextDecoder().decode(junto);
  }

  try {
    return { ok: true, dato: JSON.parse(texto) };
  } catch {
    return rechazo(400, "Faltan datos.");
  }
}
