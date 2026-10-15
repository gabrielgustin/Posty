import { z } from "zod";
import { pedirJSON, type Uso } from "./openrouter";

// Lo que Haiku mira en una imagen: describe las fotos de la marca (una sola vez, al subirlas) y revisa
// cada imagen generada antes de entregarla. Solo corre en el servidor.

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

const EsquemaRevision = z.object({ tieneTexto: z.boolean(), tienePersonas: z.boolean(), motivo: z.string() });

// Una imagen generada solo se entrega si no tiene letras ni personas: el texto lo pone la app con la
// tipografía de la marca, y las caras generadas no son de nadie real.
export async function revisarImagen(url: string): Promise<{ aceptable: boolean; motivo: string; uso: Uso }> {
  const { dato, uso } = await pedirJSON({
    sistema:
      "Revisás imágenes que se van a usar como fondo de una publicación. Indicá si la imagen contiene texto, letras, números, logos o marcas de agua, y si contiene personas, rostros o manos. Respondé con precisión: una textura o un objeto sin letras legibles NO tiene texto.",
    mensajes: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url } },
          { type: "text", text: "Revisá esta imagen." },
        ],
      },
    ],
    esquema: EsquemaRevision,
    nombre: "revision",
    maxTokens: 300,
  });
  // Si la revisión no se pudo hacer, no se entrega: es mejor volver al fondo de marca que arriesgar.
  if (!dato) return { aceptable: false, motivo: "No se pudo revisar la imagen.", uso };
  const problema = dato.tieneTexto ? "tiene texto" : dato.tienePersonas ? "tiene personas" : "";
  return { aceptable: !problema, motivo: problema ? `La imagen ${problema}.` : "", uso };
}
