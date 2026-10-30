import { archivoGoogleValido, nombreGoogleValido, reescribirCss, urlCssGoogle } from "@/lib/fuentes-google";

// Tipografías de Google Fonts servidas desde nuestro dominio: el navegador de la persona nunca habla con Google. Pública (la usan
// también las páginas compartidas). Solo pide a fonts.googleapis.com y fonts.gstatic.com, con nombres y archivos de listas blancas.
//   GET /api/fuentes?familia=Playfair+Display  → el CSS (solo bloques latinos, con los archivos apuntando acá)
//   GET /api/fuentes?archivo=s/…/v…/….woff2    → el archivo de la tipografía
const AGENTE = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const MAX_CSS = 100 * 1024;
const MAX_ARCHIVO = 2 * 1024 * 1024;

async function traer(url: string, max: number): Promise<ArrayBuffer | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": AGENTE }, signal: AbortSignal.timeout(5000), redirect: "error" });
    if (!r.ok) return null;
    const buf = await r.arrayBuffer();
    return buf.byteLength <= max ? buf : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams;

  const archivo = q.get("archivo");
  if (archivo !== null) {
    if (!archivoGoogleValido(archivo)) return new Response("no encontrada", { status: 404 });
    const buf = await traer(`https://fonts.gstatic.com/${archivo}`, MAX_ARCHIVO);
    if (!buf) return new Response("no encontrada", { status: 404 });
    return new Response(buf, { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable" } });
  }

  const familia = (q.get("familia") ?? "").replace(/\+/g, " ").trim().replace(/\s+/g, " ");
  if (!nombreGoogleValido(familia)) return new Response("nombre inválido", { status: 400 });
  // Si Google no conoce esos pesos, se reintenta sin ellos (hay tipografías de un solo peso).
  const buf = (await traer(urlCssGoogle(familia), MAX_CSS)) ?? (await traer(urlCssGoogle(familia, false), MAX_CSS));
  const css = buf ? reescribirCss(new TextDecoder().decode(buf)) : "";
  if (!css) return new Response("no encontrada", { status: 404 });
  return new Response(css, { headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=86400, s-maxage=604800" } });
}
