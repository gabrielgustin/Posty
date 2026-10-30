import { RUTAS_PERMITIDAS, type Entrada } from "@/lib/diseno/patch";
import { FONDOS } from "@/lib/fondos/registro";
import { CATEGORIAS } from "@/lib/fondos/tipos";
import type { Estudio, Formato } from "@/lib/tipos";
import { ajusteDeEjemplo } from "./ajustar-ejemplo";
import {
  entradaDe,
  EsquemaRespuestaModelo,
  interpretar,
  type MarcaAjuste,
  type PedidoAjuste,
  type RespuestaAjuste,
} from "./interpretar-ajuste";
import { iaDisponible, motivoDeError, pedirJSON, SIN_USO, sumarUso, usoDeError, type MensajeIA, type Uso } from "./openrouter";
import { describirPerfil, FORMATO_DE_PIEZA, reglasDe } from "./perfil";

export * from "./interpretar-ajuste";

// "¿Querés cambiar algo?": el modelo no reescribe la pieza; devuelve operaciones chicas sobre el documento
// de diseño y los textos (un patch), una pregunta si el pedido es ambiguo o imposible, o el pedido de un
// fondo con IA (etapa 5; hoy se contesta con fondos de la biblioteca). Todo patch se valida con
// aplicarPatch antes de salir del servidor: si no aplica, se reintenta una vez con el error.

function catalogo() {
  return FONDOS.map((f) => {
    const p = f.params;
    const rangos = (Object.keys(p) as (keyof typeof p)[]).map((k) => `${k} ${p[k].min}–${p[k].max}`).join(", ");
    return `- ${f.id} · ${f.nombre} · ${CATEGORIAS[f.categoria]} · ${rangos}`;
  }).join("\n");
}

const RUTAS = `Rutas que podés cambiar (cualquier otra se rechaza):
- titulo, bajada, cierre, texto: texto nuevo completo para ese campo.
- puntos.<n>.titulo, puntos.<n>.texto (n empieza en 0): texto de un punto. puntos: lista completa [{titulo, texto}] solo si cambian varios.
- hashtags: lista completa (vacía para sacarlos).
- elementos.<titulo|bajada|area|puntos|cierre|logo>.tamano: escala de 0.5 a 2 (1 es el tamaño de siempre; "más grande" ≈ ×1.25, "más chico" ≈ ×0.8).
- elementos.logo.x y elementos.logo.y: el logo suelto en CUALQUIER punto de la portada, en porcentaje: x de 0 (izquierda) a 100 (derecha), y de 0 (arriba) a 100 (abajo), siempre dentro de los márgenes. Siempre pedí las dos juntas. "Arriba a la derecha" = x 100, y 0; "arriba a la izquierda" = x 0, y 0; "abajo a la derecha" = x 100, y 100; "centrado" o "al centro" = x 50 sin cambiar la y; "en el medio de la placa" = x 50, y 50; "un poco más abajo" = sumá ~10 a la y actual; "pegado al borde" = 0 o 100. Si el pedido es solo izquierda, centro o derecha de siempre, usá la alineación.
- elementos.<…>.alineacion: "izquierda", "centro" o "derecha" (para el logo lo devuelve a su lugar de siempre, arriba). elementos.<…>.visible: true o false (false para sacar el logo o un texto, true para volver a mostrarlo). Valen para la portada.
- colores.texto, colores.acento, colores.suave: color hexadecimal (#RRGGBB), o null para volver al de la paleta. El texto se ajusta solo para que se lea: no cambies colores salvo que lo pidan.
- fondo.id: id de un fondo de la biblioteca, o "clasico" para volver al fondo de siempre de la marca.
- fondo.params.<intensidad|escala|angulo|contraste>: número dentro del rango del fondo (solo si la placa ya tiene un fondo de la biblioteca o lo cambiás en el mismo pedido).
- fondo.variante: "primario", "secundario" o "fondo": qué color de la marca domina el fondo.
- oscurecer: capa oscura de 0 a 0.9 sobre el fondo (para "más oscuro" o para que se lea mejor una foto).
- imagen: null para quitar la foto propia (solo si lo piden; si no, la foto se queda).
Para los textos no uses x, y ni ancho (las posiciones libres de los textos llegan con el editor manual); el logo sí se puede mover con x e y.`;

function sistema(m: MarcaAjuste, formato: Formato) {
  return `Sos el diseñador y redactor de Posty. La persona mira una placa de Instagram ya armada y pide un cambio. No rehacés la pieza: devolvés solo las operaciones mínimas que cumplen el pedido.

${describirPerfil(m)}
Colores de la marca: primario ${m.colores.primario}, secundario ${m.colores.secundario}, acento ${m.colores.acento}, fondo ${m.colores.fondo}.

Reglas del rubro:
${reglasDe(m.rubro) || "- Sin reglas especiales."}

${FORMATO_DE_PIEZA}
Esta pieza es un ${formato}.

${RUTAS}

Biblioteca de fondos (id · nombre · estilo · parámetros con rango):
${catalogo()}

Cómo responder (JSON):
- tipo "patch": operaciones con lo mínimo para cumplir el pedido y un mensaje corto en el trato de la marca que diga qué cambiaste. Los textos nuevos respetan la voz, los largos y las reglas del rubro; no cambies el tema de la pieza salvo que lo pidan.
- tipo "aclaracion": si el pedido es ambiguo, imposible con estas rutas o pide datos que no tenés (precios, nombres, fechas que la marca no cargó), una pregunta breve. Nunca inventes datos. operaciones vacía.
- tipo "rehacer": si piden rehacer o recrear la pieza entera, otra versión, otro enfoque o un texto totalmente nuevo (no un cambio puntual). operaciones vacía y un mensaje corto.
- tipo "fondoIA": si piden un fondo o una imagen creada con IA (una foto que no existe, una ilustración). Poné en descripcionFondo qué pidieron y en fondos hasta 3 ids de la biblioteca que se acerquen.
- explicito: true solo si el pedido nombra ese cambio de forma directa. Las rutas "editadas a mano" no se tocan salvo pedido explícito.
- fondos y descripcionFondo van vacíos cuando no se usan.`;
}

function mensajeDe(p: PedidoAjuste, entrada: Entrada) {
  const { contenido, diseno } = entrada;
  const textos = {
    titulo: contenido.titulo,
    bajada: contenido.bajada,
    puntos: contenido.puntos,
    cierre: contenido.cierre,
    texto: contenido.texto,
    hashtags: contenido.hashtags,
    fotoPropia: Boolean(contenido.imagen),
  };
  return `Tema de la pieza: ${p.pieza.tema} (área: ${p.pieza.area}).
Textos actuales: ${JSON.stringify(textos)}
Diseño actual: ${JSON.stringify({ fondo: diseno.fondo, colores: diseno.colores, oscurecer: diseno.oscurecer, elementos: diseno.elementos })}
Editado a mano (no tocar salvo pedido explícito): ${diseno.editadoAMano.length ? diseno.editadoAMano.join(", ") : "nada"}

Pedido: ${p.pedido}`;
}

// Sin sesión (la demostración) no se usa la IA: resuelven las reglas de ejemplo.
export async function ajustarPieza(p: PedidoAjuste, conIA = true): Promise<RespuestaAjuste & { uso: Uso }> {
  const entrada = entradaDe(p.pieza, p.estudio);
  if (!conIA || !iaDisponible()) return { ...interpretar(p, entrada, ajusteDeEjemplo(p, entrada)).respuesta, uso: SIN_USO };

  let uso: Uso = SIN_USO;
  const mensajes: MensajeIA[] = [{ role: "user", content: mensajeDe(p, entrada) }];
  try {
    for (let intento = 0; intento < 2; intento++) {
      const r = await pedirJSON({ sistema: sistema(p.estudio, p.pieza.formato), mensajes, esquema: EsquemaRespuestaModelo, nombre: "ajuste", maxTokens: 3000 });
      uso = sumarUso(uso, r.uso);
      if (!r.dato) break;
      const { respuesta, errores } = interpretar(p, entrada, r.dato);
      if (errores.length === 0) return { ...respuesta, uso };
      // Una sola corrección: se le muestra el error y se le pide que lo arregle.
      mensajes.push(
        { role: "assistant", content: JSON.stringify(r.dato) },
        { role: "user", content: `Ese cambio no se pudo aplicar: ${errores.join("; ")}. Corregilo usando solo las rutas permitidas (${RUTAS_PERMITIDAS.length} rutas) o respondé con una aclaración.` },
      );
    }
  } catch (error) {
    const perdido = usoDeError(error);
    return { tipo: "error", mensaje: `${motivoDeError(error)} La placa no cambió.`, uso: perdido ? sumarUso(uso, perdido) : uso };
  }
  return { tipo: "error", mensaje: "No pudimos interpretar el pedido. La placa no cambió: probá decirlo de otra forma.", uso };
}

// Validación del cuerpo que llega a /api/ajustar.
export function esPedidoAjuste(dato: unknown): dato is PedidoAjuste {
  const d = dato as PedidoAjuste;
  const hex = (c: unknown) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
  return (
    typeof d?.pedido === "string" &&
    d.pedido.trim().length > 1 &&
    d.pedido.length <= 600 &&
    typeof d.estudio?.nombre === "string" &&
    typeof d.estudio.voz?.trato === "string" &&
    typeof d.estudio.rubro === "string" &&
    Array.isArray(d.estudio.temasProhibidos) &&
    ["primario", "secundario", "acento", "fondo"].every((k) => hex(d.estudio.colores?.[k as keyof Estudio["colores"]])) &&
    typeof d.pieza?.id === "string" &&
    ["post", "carrusel", "historia", "reel"].includes(d.pieza.formato) &&
    typeof d.pieza.tema === "string" &&
    typeof d.pieza.contenido?.titulo === "string" &&
    Array.isArray(d.pieza.contenido.puntos) &&
    Array.isArray(d.pieza.contenido.hashtags) &&
    JSON.stringify(d.pieza.contenido).length < 20_000
  );
}
