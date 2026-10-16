import { z } from "zod";
import { pedirJSON, type Uso } from "./openrouter";

// Lo que Haiku mira en una imagen: describe las fotos de la marca (una sola vez, al subirlas) para poder
// elegir la que va con cada tema. Solo corre en el servidor.

const EsquemaDescripcion = z.object({ descripcion: z.string() });

export async function describirFoto(url: string): Promise<{ descripcion: string; uso: Uso }> {
  const { dato, uso } = await pedirJSON({
    sistema:
      "Describís fotos de una marca para poder elegir cuál acompaña a un tema de contenido. Respondé en español, en una o dos oraciones de hasta 200 caracteres: qué se ve (lugar, objeto, actividad, ambiente, colores). No describas a las personas por su aspecto físico ni las identifiques.",
    mensajes: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url } },
          { type: "text", text: "Describí esta foto." },
        ],
      },
    ],
    esquema: EsquemaDescripcion,
    nombre: "descripcion",
    maxTokens: 400,
  });
  return { descripcion: (dato?.descripcion ?? "").trim().slice(0, 240), uso };
}
