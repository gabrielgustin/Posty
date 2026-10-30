import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";

// Lector de sitios web para «Leer mi sitio». Solo se usa en el servidor. El sitio es de un tercero: se bloquea todo lo que
// no sea un sitio público (SSRF), se limita tamaño, tiempo y cantidad de páginas, y se respeta robots.txt.

export type MotivoSitio = "invalida" | "robots" | "inaccesible" | "usa-js" | "tiempo";
export class ErrorSitio extends Error {
  constructor(public motivo: MotivoSitio) {
    super(motivo);
  }
}

export const MAX_PAGINAS = 5;
const MAX_BYTES = 1_500_000;
const MAX_TEXTO_PAGINA = 8_000;
const MAX_TEXTO_TOTAL = 24_000;
const MS_POR_PAGINA = 8_000;
const MS_TOTAL = 20_000;
const MAX_REDIRECCIONES = 3;
const AGENTE = "PostyBot (+https://www.posty.com.ar)";

const bloqueadas = new BlockList();
for (const [red, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const)
  bloqueadas.addSubnet(red, bits, "ipv4");
for (const [red, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const)
  bloqueadas.addSubnet(red, bits, "ipv6");

// true si la dirección no es de un sitio público (o no es una dirección).
export function ipBloqueada(ip: string): boolean {
  const familia = isIP(ip);
  if (!familia) return true;
  if (familia === 4) return bloqueadas.check(ip, "ipv4");
  // IPv4 dentro de IPv6 (::ffff:a.b.c.d): se bloquea siempre, en cualquiera de sus escrituras.
  const compacta = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  return /^::ffff:/i.test(compacta) || bloqueadas.check(compacta, "ipv6");
}

// Dirección válida para leer: http(s), puerto 80 o 443, sin usuario ni clave y con nombre de sitio público.
export function validarUrl(texto: string): URL | null {
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(texto.trim()) ? texto.trim() : `https://${texto.trim()}`);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "80" && url.port !== "443") return null;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
  if (!host) return null;
  if (isIP(host)) return ipBloqueada(host) ? null : url;
  if (!host.includes(".") || host === "localhost" || /\.(local|localhost|internal|lan|home|corp)$/.test(host)) return null;
  return url;
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodificar = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : " ";
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });

// Texto legible de una página: título y descripción, y el cuerpo sin scripts, menús ni pie.
export function htmlATexto(html: string, max = MAX_TEXTO_PAGINA): string {
  const titulo = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  const descripcion = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ?? "";
  const cuerpo = html
    .replace(/<(script|style|noscript|nav|footer|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|h[1-6]|section|article|br|tr)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const texto = decodificar([titulo, descripcion, cuerpo].join("\n"))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return texto.slice(0, max);
}

const PALABRAS = ["servicio", "nosotros", "quienes", "equipo", "pregunta", "faq", "proceso", "como-trabaj", "trabaj", "zona", "contacto", "especialidad", "area", "producto"];
const NO_PAGINA = /\.(pdf|jpe?g|png|gif|webp|svg|ico|zip|mp4|mp3|css|js|xml|docx?|xlsx?)$/i;
const sinWww = (h: string) => h.toLowerCase().replace(/^www\./, "");

// Enlaces del mismo sitio, los que parecen más útiles primero (servicios, nosotros, preguntas…).
export function enlacesInternos(html: string, base: URL, max = MAX_PAGINAS - 1): URL[] {
  const vistos = new Set<string>([base.pathname.replace(/\/$/, "") || "/"]);
  const hallados: URL[] = [];
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"']+)["']/gi)) {
    let u: URL;
    try {
      u = new URL(decodificar(m[1]), base);
    } catch {
      continue;
    }
    if ((u.protocol !== "http:" && u.protocol !== "https:") || sinWww(u.hostname) !== sinWww(base.hostname) || NO_PAGINA.test(u.pathname)) continue;
    u.hash = "";
    u.search = "";
    const ruta = u.pathname.replace(/\/$/, "") || "/";
    if (vistos.has(ruta)) continue;
    vistos.add(ruta);
    hallados.push(u);
  }
  const puntaje = (u: URL) => PALABRAS.findIndex((p) => u.pathname.toLowerCase().includes(p));
  return hallados
    .map((u, i) => ({ u, i, p: puntaje(u) }))
    .sort((a, b) => (a.p < 0 ? 99 : a.p) - (b.p < 0 ? 99 : b.p) || a.i - b.i)
    .slice(0, max)
    .map((x) => x.u);
}

// ¿robots.txt deja leer esa ruta para nosotros? Gana la regla más larga; sin reglas, se puede.
export function robotsPermite(robots: string, ruta: string): boolean {
  let aplica = false;
  let hayGrupo = false;
  let mejor = { largo: -1, permite: true };
  for (const linea of robots.split(/\r?\n/)) {
    const [clave, ...resto] = linea.replace(/#.*/, "").split(":");
    const valor = resto.join(":").trim();
    const k = clave.trim().toLowerCase();
    if (k === "user-agent") {
      const nombre = valor.toLowerCase();
      if (hayGrupo && !aplica) hayGrupo = false;
      aplica = nombre === "*" || nombre === "postybot";
      hayGrupo = true;
    } else if (aplica && (k === "allow" || k === "disallow") && valor) {
      const patron = valor.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$");
      if (new RegExp(`^${patron}`).test(ruta) && valor.length > mejor.largo) mejor = { largo: valor.length, permite: k === "allow" };
    }
  }
  return mejor.permite;
}

type Respuesta = { url: URL; estado: number; tipo: string; cuerpo: string; redireccion?: string };

// Una sola petición. La dirección a la que se conecta se revisa en el momento de conectar (frena el DNS rebinding).
function pedir(url: URL, ms: number): Promise<Respuesta> {
  return new Promise((resolver, rechazar) => {
    const lookup = ((host: string, opciones: dns.LookupOptions, cb: (...a: unknown[]) => void) => {
      dns.lookup(host, { ...opciones, all: true }, (error, direcciones) => {
        if (error) return cb(error);
        const lista = direcciones as dns.LookupAddress[];
        if (!lista.length || lista.some((d) => ipBloqueada(d.address))) return cb(new ErrorSitio("invalida"));
        return opciones.all ? cb(null, lista) : cb(null, lista[0].address, lista[0].family);
      });
    }) as unknown as typeof dns.lookup;
    const modulo = url.protocol === "https:" ? https : http;
    const req = modulo.request(url, { method: "GET", lookup, headers: { "user-agent": AGENTE, accept: "text/html,application/xhtml+xml,text/plain;q=0.8", "accept-language": "es" } }, (res) => {
      const estado = res.statusCode ?? 0;
      const tipo = String(res.headers["content-type"] ?? "").toLowerCase();
      if (estado >= 300 && estado < 400 && res.headers.location) {
        res.resume();
        return resolver({ url, estado, tipo, cuerpo: "", redireccion: res.headers.location });
      }
      if (!/text\/html|application\/xhtml\+xml|text\/plain/.test(tipo)) {
        res.resume();
        return rechazar(new ErrorSitio("inaccesible"));
      }
      const trozos: Buffer[] = [];
      let bytes = 0;
      res.on("data", (c: Buffer) => {
        bytes += c.length;
        if (bytes > MAX_BYTES) {
          res.destroy();
          return;
        }
        trozos.push(c);
      });
      res.on("end", () => resolver({ url, estado, tipo, cuerpo: Buffer.concat(trozos).toString("utf8") }));
      res.on("close", () => resolver({ url, estado, tipo, cuerpo: Buffer.concat(trozos).toString("utf8") }));
      res.on("error", () => rechazar(new ErrorSitio("inaccesible")));
    });
    req.setTimeout(ms, () => req.destroy(new ErrorSitio("tiempo")));
    req.on("error", (e) => rechazar(e instanceof ErrorSitio ? e : new ErrorSitio("inaccesible")));
    req.end();
  });
}

// Trae una página siguiendo hasta 3 redirecciones, revalidando cada una.
export async function traerPagina(inicial: URL, ms = MS_POR_PAGINA): Promise<{ url: URL; cuerpo: string }> {
  let url = inicial;
  for (let n = 0; n <= MAX_REDIRECCIONES; n++) {
    if (!validarUrl(url.href)) throw new ErrorSitio("invalida");
    const r = await pedir(url, ms);
    if (r.redireccion) {
      const siguiente = validarUrl(new URL(r.redireccion, url).href);
      if (!siguiente) throw new ErrorSitio("invalida");
      url = siguiente;
      continue;
    }
    if (r.estado < 200 || r.estado >= 300) throw new ErrorSitio("inaccesible");
    return { url: r.url, cuerpo: r.cuerpo };
  }
  throw new ErrorSitio("inaccesible");
}

export interface SitioLeido {
  paginas: { url: string; texto: string }[];
}

// Lee la portada y hasta 4 páginas más del mismo sitio. Lanza ErrorSitio si no se puede.
export async function leerSitio(direccion: string): Promise<SitioLeido> {
  const inicio = validarUrl(direccion);
  if (!inicio) throw new ErrorSitio("invalida");
  const limite = Date.now() + MS_TOTAL;
  const quedan = () => Math.max(1_000, Math.min(MS_POR_PAGINA, limite - Date.now()));
  // robots.txt: si no se puede leer, se sigue (no hay reglas que respetar).
  const robots = await traerPagina(new URL("/robots.txt", inicio), 3_000).then((r) => r.cuerpo).catch(() => "");
  if (!robotsPermite(robots, inicio.pathname || "/")) throw new ErrorSitio("robots");

  const portada = await traerPagina(inicio, quedan());
  const paginas = [{ url: portada.url.href, texto: htmlATexto(portada.cuerpo) }];
  if (paginas[0].texto.length < 300) throw new ErrorSitio("usa-js");
  let total = paginas[0].texto.length;
  for (const u of enlacesInternos(portada.cuerpo, portada.url)) {
    if (paginas.length >= MAX_PAGINAS || total >= MAX_TEXTO_TOTAL || Date.now() >= limite) break;
    if (!robotsPermite(robots, u.pathname)) continue;
    try {
      const p = await traerPagina(u, quedan());
      const texto = htmlATexto(p.cuerpo, Math.min(MAX_TEXTO_PAGINA, MAX_TEXTO_TOTAL - total));
      if (texto.length > 100) {
        paginas.push({ url: p.url.href, texto });
        total += texto.length;
      }
    } catch (e) {
      if (e instanceof ErrorSitio && e.motivo === "invalida") continue; // una página rara no tumba el resto
    }
  }
  return { paginas };
}
