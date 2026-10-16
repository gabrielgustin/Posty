import { variantePorId, type Variante } from "@/lib/marca";
import type { Estudio, Formato, Pieza } from "@/lib/tipos";
import { validarDiseno, VERSION_DISENO, type DisenoPieza, type ElementoDiseno, type NombreElemento } from "./esquema";

type ConDiseno = Pick<Pieza, "id" | "formato" | "contenido">;

const elemento = (x: number, y: number, ancho: number, visible = true): ElementoDiseno => ({
  x,
  y,
  ancho,
  tamano: 1,
  alineacion: "izquierda",
  visible,
});

// Dónde cae hoy cada texto en la portada, en % del lienzo (medido sobre las plantillas de
// components/piezas). Con disposición "plantilla" son de referencia: el editor parte de acá
// cuando la persona mueve algo por primera vez.
const PORTADAS: Record<"post" | "carrusel" | "vertical", Record<NombreElemento, ElementoDiseno>> = {
  // 1080 × 1350, margen de 88 px. El bloque de texto va abajo, con los puntos y el pie con el cierre.
  post: {
    logo: elemento(8.1, 6.5, 83.7),
    area: elemento(8.1, 40, 83.7),
    titulo: elemento(8.1, 44, 83.7),
    bajada: elemento(8.1, 60, 83.7),
    puntos: elemento(8.1, 68, 83.7),
    cierre: elemento(8.1, 89, 83.7),
  },
  // Primera lámina: título más grande y el botón de deslizar; los puntos y el cierre van en sus láminas.
  carrusel: {
    logo: elemento(8.1, 6.5, 83.7),
    area: elemento(8.1, 42, 83.7),
    titulo: elemento(8.1, 46, 83.7),
    bajada: elemento(8.1, 64, 83.7),
    puntos: elemento(8.1, 70, 83.7, false),
    cierre: elemento(8.1, 89, 83.7, false),
  },
  // 1080 × 1920 con las franjas de Instagram libres; el bloque va centrado en la altura.
  vertical: {
    logo: elemento(8.9, 27, 82.2),
    area: elemento(8.9, 39, 82.2),
    titulo: elemento(8.9, 43, 82.2),
    bajada: elemento(8.9, 58, 82.2),
    puntos: elemento(8.9, 66, 82.2, false),
    cierre: elemento(8.9, 80, 82.2, false),
  },
};

const disposicionDe = (formato: Formato) => (formato === "post" || formato === "carrusel" ? formato : "vertical");

// Fondo de la portada en las plantillas: el post rota entre los tres fondos de la marca según su id;
// la portada del carrusel, la historia y el reel usan siempre el primario.
export function varianteDePortada(pieza: Pick<Pieza, "id" | "formato">): Variante {
  return pieza.formato === "post" ? variantePorId(pieza.id) : "primario";
}

// Documento equivalente al diseño actual de las plantillas. Sin colores propios: la paleta de la marca
// (o la de sobre foto) se sigue calculando al dibujar, así que la pieza se ve exactamente igual.
// `estudio` queda en la firma para las próximas etapas (fondos y contraste según la marca).
export function disenoPorDefecto(pieza: ConDiseno, estudio: Estudio): DisenoPieza {
  void estudio;
  const foto = pieza.contenido.imagen;
  return {
    v: VERSION_DISENO,
    fondo: foto ? { tipo: "foto", src: foto } : { tipo: "clasico", variante: varianteDePortada(pieza) },
    colores: {},
    oscurecer: 0,
    disposicion: "plantilla",
    elementos: structuredClone(PORTADAS[disposicionDe(pieza.formato)]),
    editadoAMano: [],
  };
}

// Diseño con el que se dibuja una pieza: el guardado si es válido, si no el de siempre.
export function disenoDe(pieza: ConDiseno, estudio: Estudio): DisenoPieza {
  const guardado = pieza.contenido.diseno;
  if (guardado) {
    const r = validarDiseno(guardado);
    if (r.ok) return r.diseno;
  }
  return disenoPorDefecto(pieza, estudio);
}
