import type { Estudio } from "@/lib/tipos";

// Qué le falta al perfil de una marca para que el contenido salga mejor.
// Lo usan la pantalla del Perfil y la lista de primeros pasos del calendario.
export function pendientes(e: Estudio) {
  const reglas: [boolean, string, string][] = [
    [!!e.descripcion.trim(), "Contar qué hace el negocio", "negocio"],
    [e.areas.length > 0, "Cargar áreas o servicios", "negocio"],
    [e.diferenciales.length > 0, "Sumar diferenciales", "negocio"],
    [!!(e.preguntas?.length || e.proceso?.length || e.errores?.length), "Sumar tu material: preguntas, proceso o errores comunes", "negocio"],
    // Logo subido (imagen con dirección) o símbolo elegido en el perfil: los dos cuentan como logo.
    [e.logo?.tipo === "imagen" ? !!e.logo.src?.trim() : !!e.logo?.tipo, "Subir el logo", "negocio"],
    [e.voz.palabrasSi.length > 0, "Palabras propias de la marca", "voz"],
    [e.voz.palabrasNo.length > 0, "Palabras a evitar", "voz"],
    [!!e.voz.llamado.trim(), "Definir el llamado a la acción", "voz"],
    [!!e.publico.descripcion.trim(), "Describir al público", "publico"],
    [e.objetivos.length > 0, "Elegir objetivos", "publico"],
    [e.pilares.length > 0, "Definir pilares de contenido", "contenido"],
    [e.temasPermitidos.length >= 5, "Cargar al menos 5 temas", "contenido"],
    [e.temasProhibidos.length > 0, "Indicar temas prohibidos", "contenido"],
    [!!(e.contacto.whatsapp || e.contacto.email), "Sumar un WhatsApp o un mail", "contacto"],
    [!!e.contacto.web.trim(), "Sumar la web", "contacto"],
  ];
  const faltan = reglas.filter(([listo]) => !listo).map(([, texto, seccion]) => ({ texto, seccion }));
  return { porcentaje: Math.round(((reglas.length - faltan.length) / reglas.length) * 100), faltan };
}
