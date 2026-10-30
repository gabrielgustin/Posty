import { z } from "zod";
import { validarDiseno, type DisenoPieza } from "@/lib/diseno/esquema";
import { aplicarPatch, Operacion, type Entrada, type Patch } from "@/lib/diseno/patch";
import { disenoPorDefecto } from "@/lib/diseno/por-defecto";
import { elegirFondo } from "@/lib/fondos/elegir";
import { fondoPorId } from "@/lib/fondos/registro";
import type { Contenido, Estudio, Formato } from "@/lib/tipos";
import type { Perfil } from "./tipos";

// Lo puro de "¿Querés cambiar algo?": tipos, esquema de la respuesta del modelo y cómo se convierte en
// la respuesta para la pantalla. No llama a ningún servicio (lo usan el servidor, las pruebas y la muestra).
// Perfil de la marca más lo que hace falta para el diseño (sus colores y su tipografía de títulos).
export type MarcaAjuste = Perfil & Pick<Estudio, "colores" | "tipografia">;

export interface PiezaAjuste {
  id: string;
  formato: Formato;
  area: string;
  tema: string;
  contenido: Contenido;
}

export interface PedidoAjuste {
  estudio: MarcaAjuste;
  pieza: PiezaAjuste;
  pedido: string;
}

export type RespuestaAjuste =
  | { tipo: "patch"; mensaje: string; patch: Patch }
  | { tipo: "aclaracion"; mensaje: string; fondos?: string[] }
  // Pidió un fondo creado con IA: la pantalla ofrece crearlo (con `descripcion`) y, de alternativa, estos de la biblioteca.
  | { tipo: "fondoIA"; mensaje: string; descripcion: string; fondos: string[] }
  // Pidió rehacer la pieza entera (otro enfoque, una versión nueva): lo resuelve el asistente que redacta de cero.
  | { tipo: "rehacer"; mensaje: string }
  | { tipo: "error"; mensaje: string };

export const EsquemaRespuestaModelo = z.object({
  tipo: z.enum(["patch", "aclaracion", "fondoIA", "rehacer"]),
  // Mensaje corto para la persona: qué se cambió, o la pregunta.
  mensaje: z.string().max(400),
  operaciones: z.array(Operacion).max(20),
  // Ids de fondos de la biblioteca para sugerir (aclaraciones y pedidos de fondo con IA).
  fondos: z.array(z.string().max(60)).max(5),
  // Para fondoIA (etapa 5): qué fondo pidió, en una frase. Vacío en los demás casos.
  descripcionFondo: z.string().max(300),
});
export type RespuestaModelo = z.infer<typeof EsquemaRespuestaModelo>;

// Documento del que se parte: el guardado si es válido; si no (pieza vieja), el diseño de siempre.
export function entradaDe(pieza: PiezaAjuste, estudio: Pick<Estudio, "colores">): Entrada {
  const guardado = pieza.contenido.diseno ? validarDiseno(pieza.contenido.diseno) : null;
  const diseno: DisenoPieza = guardado?.ok ? guardado.diseno : disenoPorDefecto(pieza, estudio as Estudio);
  return { contenido: pieza.contenido, diseno };
}

// Tres fondos de la biblioteca para ofrecer cuando no se puede hacer lo pedido.
function sugeridos(p: PedidoAjuste, ids: string[]) {
  const validos = ids.filter((id) => fondoPorId(id));
  const usados = [...validos];
  for (let i = 0; usados.length < 3 && i < 6; i++) usados.push(elegirFondo({ id: `${p.pieza.id}-${i}`, formato: p.pieza.formato }, p.estudio, usados).id);
  return [...new Set(usados)].slice(0, 3);
}

const nombres = (ids: string[]) => ids.map((id) => fondoPorId(id)?.nombre ?? id).join(", ");

// Convierte lo que devolvió el modelo (o el intérprete de ejemplo) en la respuesta para la pantalla,
// validando el patch contra el documento real. Devuelve también los errores, para reintentar.
export function interpretar(p: PedidoAjuste, entrada: Entrada, r: RespuestaModelo): { respuesta: RespuestaAjuste; errores: string[] } {
  if (r.tipo === "rehacer") return { respuesta: { tipo: "rehacer", mensaje: r.mensaje || "Dale, la rehago entera." }, errores: [] };
  if (r.tipo === "aclaracion") return { respuesta: { tipo: "aclaracion", mensaje: r.mensaje, fondos: r.fondos.filter((id) => fondoPorId(id)) }, errores: [] };
  if (r.tipo === "fondoIA") {
    const fondos = sugeridos(p, r.fondos);
    const descripcion = (r.descripcionFondo.trim() || p.pedido.trim()).slice(0, 300);
    return {
      respuesta: {
        tipo: "fondoIA",
        mensaje: `Puedo crear un fondo con IA a partir de lo que pediste. Si no, también te sirven estos de la biblioteca: ${nombres(fondos)}.`,
        descripcion,
        fondos,
      },
      errores: [],
    };
  }
  const patch = { operaciones: r.operaciones };
  const aplicado = aplicarPatch(entrada, patch, { estudio: p.estudio, formato: p.pieza.formato });
  if (!aplicado.ok) return { respuesta: { tipo: "error", mensaje: "No pudimos aplicar ese cambio." }, errores: aplicado.errores };
  if (!aplicado.cambio) {
    const aMano = aplicado.omitidas.some((o) => o.motivo === "lo cambiaste a mano");
    const ilegible = aplicado.omitidas.some((o) => o.motivo === "no se lee sobre el fondo");
    return {
      respuesta: {
        tipo: "aclaracion",
        mensaje: aMano
          ? "Eso lo ajustaste a mano y no lo quise pisar. Si querés que lo cambie igual, decímelo con todas las letras."
          : ilegible
            ? "Ese color no se leería bien sobre el fondo de esta placa. ¿Probamos con otro fondo o con otro color?"
            : "No encontré nada para cambiar. ¿Me contás qué parte de la placa querés distinta?",
      },
      errores: [],
    };
  }
  return { respuesta: { tipo: "patch", mensaje: r.mensaje || "Listo, mirá cómo queda.", patch }, errores: [] };
}

