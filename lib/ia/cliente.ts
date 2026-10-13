import type { Estudio } from "@/lib/tipos";
import type { Resultado, Solicitud } from "./tipos";

// Llamadas desde el navegador al generador, que corre en el servidor.
export async function pedirContenido(
  estudio: Estudio,
  datos: Omit<Solicitud, "estudio">,
): Promise<Resultado> {
  const solicitud: Solicitud = {
    ...datos,
    estudio: {
      nombre: estudio.nombre,
      tono: estudio.tono,
      areas: estudio.areas,
      temasProhibidos: estudio.temasProhibidos,
    },
  };
  const respuesta = await fetch("/api/generar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(solicitud),
  });
  if (!respuesta.ok) throw new Error("No se pudo generar la pieza. Probá de nuevo.");
  return respuesta.json();
}

export async function consultarIA(): Promise<boolean> {
  try {
    const respuesta = await fetch("/api/generar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consulta: "estado" }),
    });
    return Boolean((await respuesta.json()).ia);
  } catch {
    return false;
  }
}
