import type { Recuerdo } from "@/lib/memoria";
import type { Estudio, Plan } from "@/lib/tipos";

// Lo que llega a la IA se acota antes de armar el pedido: un perfil o una memoria enormes se traducen en
// tokens (plata) aunque pasen el límite de tamaño del cuerpo. Solo corre en el servidor.

export const MAX_MEMORIA = 80;
const MAX_TEXTO = 3000;
const MAX_LISTA = 60;
const MAX_CLAVES = 80;
const MAX_PROFUNDIDAD = 6;

// Recorta strings, listas y objetos de un valor JSON cualquiera (el perfil de la marca). No cambia la
// forma de lo razonable: una marca normal queda idéntica.
export function acotarJSON<T>(valor: T, profundidad = 0): T {
  if (typeof valor === "string") return (valor.length > MAX_TEXTO ? valor.slice(0, MAX_TEXTO) : valor) as T;
  if (valor === null || typeof valor !== "object") return valor;
  if (profundidad >= MAX_PROFUNDIDAD) return (Array.isArray(valor) ? [] : {}) as T;
  if (Array.isArray(valor)) return valor.slice(0, MAX_LISTA).map((x) => acotarJSON(x, profundidad + 1)) as T;
  const salida: Record<string, unknown> = {};
  for (const [clave, x] of Object.entries(valor as Record<string, unknown>).slice(0, MAX_CLAVES)) {
    salida[clave] = acotarJSON(x, profundidad + 1);
  }
  return salida as T;
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

// Hasta 80 recuerdos, cada uno con sus campos conocidos y largos acotados (los mismos que arma
// `memoriaDe` en el navegador). Lo que no tiene forma de recuerdo se descarta.
export function acotarMemoria(dato: unknown): Recuerdo[] {
  if (!Array.isArray(dato)) return [];
  const salida: Recuerdo[] = [];
  for (const r of dato) {
    if (salida.length >= MAX_MEMORIA) break;
    if (typeof r !== "object" || r === null) continue;
    const x = r as Record<string, unknown>;
    const recuerdo: Recuerdo = {
      tema: texto(x.tema, 200),
      titulo: texto(x.titulo, 200),
      formato: texto(x.formato, 20),
      fecha: texto(x.fecha, 10),
    };
    if (typeof x.angulo === "string" && x.angulo) recuerdo.angulo = x.angulo.slice(0, 200);
    const e = x.ejemplo as Record<string, unknown> | undefined;
    if (e && typeof e === "object") recuerdo.ejemplo = { bajada: texto(e.bajada, 160), texto: texto(e.texto, 300) };
    salida.push(recuerdo);
  }
  return salida;
}

// ── Perfil de la base ───────────────────────────────────────────────────────────────────────────
// Con sesión, la marca que se le da a la IA es la que está guardada en la base, no la que manda el
// navegador: así nadie puede inflar el pedido ni hacerse pasar por otra marca. Si lo guardado no tiene la
// forma que espera el generador (cuentas viejas o editadas a mano), devuelve null y se usa lo del
// navegador, igual acotado.
const esTexto = (v: unknown) => typeof v === "string";
const esLista = (v: unknown) => Array.isArray(v) && v.every(esTexto);
const esColor = (v: unknown) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

export function estudioDeCuenta(fila: { id: string; plan: Plan; estado?: string | null; perfil: unknown }): Estudio | null {
  const p = fila.perfil as Record<string, unknown> | null;
  if (!p || typeof p !== "object") return null;
  const o = (k: string) => (typeof p[k] === "object" && p[k] !== null ? (p[k] as Record<string, unknown>) : {});
  const voz = o("voz");
  const colores = o("colores");
  const completo =
    esTexto(p.nombre) && esTexto(p.rubro) && esTexto(p.bajada) && esTexto(p.descripcion) && esTexto(p.aclaracion) &&
    esTexto(p.tipografia) &&
    ["primario", "secundario", "acento", "fondo"].every((k) => esColor(colores[k])) &&
    ["vos", "usted", "tu"].includes(voz.trato as string) &&
    ["nunca", "pocos", "frecuentes"].includes(voz.emojis as string) &&
    [voz.formalidad, voz.calidez, voz.tecnicismo, voz.extension].every((n) => typeof n === "number") &&
    esLista(voz.palabrasSi) && esLista(voz.palabrasNo) && esLista(voz.frases) && esTexto(voz.llamado ?? "") &&
    esLista(p.areas) && esLista(p.diferenciales) && esLista(p.objetivos) && esLista(p.pilares) &&
    esLista(p.temasPermitidos) && esLista(p.temasProhibidos) && esLista(p.hashtagsFijos) &&
    esTexto(o("publico").descripcion) && esTexto(o("contacto").whatsapp);
  if (!completo) return null;
  const { logo: _logo, fuentesPropias: _fuentes, ...resto } = p;
  void _logo;
  void _fuentes;
  const estudio = acotarJSON({ ...resto, id: fila.id, slug: fila.id, plan: fila.plan, estado: fila.estado ?? "activa" });
  // El logo (a veces una imagen embebida) no aporta al texto: se reemplaza por uno mínimo.
  return { ...estudio, logo: { tipo: "simbolo", simbolo: "monograma" } } as unknown as Estudio;
}
