import { esOscuro } from "@/lib/marca";
import type { Operacion, Entrada } from "@/lib/diseno/patch";
import { elegirFondo } from "@/lib/fondos/elegir";
import { FONDOS } from "@/lib/fondos/registro";
import { normalizar } from "@/lib/texto";
import type { PedidoAjuste, RespuestaModelo } from "./interpretar-ajuste";

// Sin IA conectada (modo demostración) los pedidos de diseño más comunes se resuelven con reglas: tamaños,
// alineación, fondo, colores, hashtags y foto. Reescribir textos necesita la IA: se avisa con una aclaración.

const op = (ruta: string, valor: Operacion["valor"]): Operacion => ({ ruta, valor, explicito: true });
const redondo = (x: number) => Math.round(x * 100) / 100;

const respuesta = (mensaje: string, operaciones: Operacion[]): RespuestaModelo => ({
  tipo: operaciones.length ? "patch" : "aclaracion",
  mensaje,
  operaciones,
  fondos: [],
  descripcionFondo: "",
});

const ELEMENTOS: [RegExp, "titulo" | "bajada" | "logo" | "puntos" | "cierre" | "area"][] = [
  [/titul/, "titulo"],
  [/bajada|subtitul/, "bajada"],
  [/logo/, "logo"],
  [/punto|lista/, "puntos"],
  [/cierre/, "cierre"],
  [/area|etiqueta/, "area"],
];

export function ajusteDeEjemplo(p: PedidoAjuste, { contenido, diseno }: Entrada): RespuestaModelo {
  const t = normalizar(p.pedido);
  const el = ELEMENTOS.find(([re]) => re.test(t))?.[1];
  const usados = diseno.fondo.tipo === "codigo" ? [diseno.fondo.id] : [];

  if (/(rehac|recre|de nuevo|desde cero|otra version|otro enfoque|hacela nueva|nueva version)/.test(t))
    return { tipo: "rehacer", mensaje: "Dale, la rehago entera.", operaciones: [], fondos: [], descripcionFondo: "" };

  if (/logo/.test(t) && /(arriba|abajo|centro|medio|izquierd|derech|esquina|mas arriba|mas abajo)/.test(t)) {
    const actual = diseno.elementos.logo;
    const libre = diseno.logoLibre ? actual : { x: 0, y: 0 };
    // «Al centro» es centrado en horizontal (mantiene la altura); «en el medio de la placa» también en vertical.
    const x = /izquierd/.test(t) ? 0 : /derech/.test(t) ? 100 : /(centro|medio)/.test(t) ? 50 : libre.x;
    const y = /mas arriba/.test(t) ? Math.max(0, libre.y - 10) : /mas abajo/.test(t) ? Math.min(100, libre.y + 10) : /arriba/.test(t) ? 0 : /abajo/.test(t) ? 100 : /medio/.test(t) ? 50 : libre.y;
    return respuesta("Moví el logo.", [op("elementos.logo.x", x), op("elementos.logo.y", y)]);
  }
  if (/logo/.test(t) && /(saca|quita|sin |borra|elimina|oculta)/.test(t)) return respuesta("Saqué el logo.", [op("elementos.logo.visible", false)]);
  if (/logo/.test(t) && /(mostra|volve|pone|agrega)/.test(t) && !/(centr|derech|izquierd)/.test(t)) return respuesta("Volví a poner el logo.", [op("elementos.logo.visible", true)]);

  if (/(fondo|imagen|foto).*(con ia|inteligencia artificial|generad|ilustrac)/.test(t))
    return { tipo: "fondoIA", mensaje: "", operaciones: [], fondos: [], descripcionFondo: p.pedido.slice(0, 300) };

  if (/hashtag/.test(t) && /(saca|quita|sin |borra|elimina)/.test(t)) return respuesta("Saqué los hashtags.", [op("hashtags", [])]);

  if (/(saca|quita|sin) (la )?foto/.test(t)) {
    if (!contenido.imagen) return respuesta("Esta placa no tiene foto propia. ¿Querés cambiar el fondo?", []);
    return respuesta("Saqué la foto y volvimos al fondo de la marca.", [op("imagen", null)]);
  }

  const mas = /(mas grande|agranda|grande|aumenta)/.test(t);
  const menos = /(mas chic|achica|mas peque|reduc|chiquit)/.test(t);
  if (el && (mas || menos)) {
    const actual = diseno.elementos[el].tamano;
    return respuesta(mas ? "Lo agrandé." : "Lo achiqué.", [op(`elementos.${el}.tamano`, redondo(actual * (mas ? 1.25 : 0.8)))]);
  }

  const lado = /centr/.test(t) ? "centro" : /derech/.test(t) ? "derecha" : /izquierd/.test(t) ? "izquierda" : null;
  if (lado) {
    const cuales = el ? [el] : (["logo", "area", "titulo", "bajada", "puntos"] as const);
    return respuesta(lado === "centro" ? "Lo centré." : `Lo pasé a la ${lado}.`, cuales.map((e) => op(`elementos.${e}.alineacion`, lado)));
  }

  if (el && /(saca|quita|oculta|sin )/.test(t)) return respuesta("Lo saqué de la portada.", [op(`elementos.${el}.visible`, false)]);

  if (/fondo/.test(t) || /oscur|clar/.test(t)) {
    if (contenido.imagen && !/foto/.test(t)) {
      if (/oscur/.test(t)) return respuesta("Oscurecí la foto para que se lea mejor.", [op("oscurecer", redondo(Math.min(0.9, diseno.oscurecer + 0.25)))]);
      return respuesta("Esta placa usa tu foto de fondo. ¿Querés que la saque y usemos un fondo de la biblioteca?", []);
    }
    if (/(de antes|original|clasico|de siempre)/.test(t)) return respuesta("Volví al fondo de siempre de tu marca.", [op("fondo.id", "clasico")]);
    if (/oscur/.test(t)) {
      const { primario, secundario, fondo } = p.estudio.colores;
      const oscura = ([["primario", primario], ["secundario", secundario], ["fondo", fondo]] as const).find(([, c]) => esOscuro(c));
      const actual = diseno.fondo.tipo === "codigo" || diseno.fondo.tipo === "clasico" ? diseno.fondo.variante : undefined;
      if (oscura && oscura[0] !== actual) return respuesta("Usé el color más oscuro de tu marca de fondo.", [op("fondo.variante", oscura[0])]);
      return respuesta("Oscurecí el fondo.", [op("oscurecer", redondo(Math.min(0.9, diseno.oscurecer + 0.25)))]);
    }
    const categoria = /minimal|simple|limpio|sobrio/.test(t)
      ? "minimalista"
      : /elegant/.test(t)
        ? "elegante"
        : /vibrant|color|alegre/.test(t)
          ? "vibrante"
          : /textur/.test(t)
            ? "textura"
            : /geometr/.test(t)
              ? "geometrico"
              : /organic|natural/.test(t)
                ? "organico"
                : null;
    const opciones = FONDOS.filter((f) => (!categoria || f.categoria === categoria) && !usados.includes(f.id));
    if (categoria || /(otro|cambia|distint|nuevo)/.test(t)) {
      const elegido = categoria ? opciones[Math.abs(p.pieza.id.length + t.length) % opciones.length] : FONDOS.find((f) => f.id === elegirFondo(p.pieza, p.estudio, usados).id)!;
      return respuesta(`Probé con el fondo “${elegido.nombre}”.`, [op("fondo.id", elegido.id)]);
    }
  }

  if (/color/.test(t) && /marca|acento/.test(t)) {
    const destino = el === "titulo" || !el ? "colores.texto" : "colores.acento";
    return respuesta("Usé el color de tu marca.", [op(destino, p.estudio.colores.acento)]);
  }

  if (/(corto|largo|formal|cercan|simple|ejemplo|titulo|cierre|texto|redact|escrib|agrega|suma|pone que|menciona)/.test(t))
    return respuesta("Para reescribir textos hace falta la IA conectada. Mientras tanto puedo cambiar tamaños, alineación, fondo y colores.", []);

  return respuesta("No me quedó claro qué querés cambiar. ¿Es el texto, el fondo, los colores o el tamaño de algo?", []);
}
