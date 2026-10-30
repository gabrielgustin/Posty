import http from "node:http";
import { describe, expect, it } from "vitest";
import { enlacesInternos, ErrorSitio, htmlATexto, ipBloqueada, leerSitio, robotsPermite, validarUrl } from "@/lib/ia/sitio/lector";

describe("direcciones bloqueadas (SSRF)", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fc00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "no-es-una-ip"])(
    "%s se bloquea",
    (ip) => expect(ipBloqueada(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "142.250.78.14", "2606:4700:4700::1111"])("%s pasa", (ip) => expect(ipBloqueada(ip)).toBe(false));
});

describe("validarUrl", () => {
  it.each([
    "file:///etc/passwd",
    "gopher://example.com",
    "http://user:clave@example.com",
    "http://example.com:22",
    "http://localhost",
    "http://localhost./",
    "http://intranet",
    "http://servidor.local",
    "http://127.0.0.1",
    "http://2130706433",
    "http://0x7f.1",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "",
  ])("rechaza %s", (u) => expect(validarUrl(u)).toBeNull());
  it("acepta sitios públicos, con o sin esquema", () => {
    expect(validarUrl("https://www.ejemplo.com.ar/servicios")?.hostname).toBe("www.ejemplo.com.ar");
    expect(validarUrl("ejemplo.com.ar")?.protocol).toBe("https:");
  });
});

describe("texto, enlaces y robots", () => {
  const html = `<html><head><title>Estudio &amp; Asociados</title><meta name="description" content="Derecho de familia"></head>
    <body><nav>Inicio Contacto</nav><script>alert(1)</script><h1>Quiénes somos</h1><p>Trabajamos&nbsp;en la zona norte.</p>
    <a href="/servicios">Servicios</a><a href="/blog/uno">Blog</a><a href="https://otro.com/x">Otro</a><a href="/logo.png">Logo</a><a href="/preguntas-frecuentes#a">FAQ</a></body></html>`;
  it("saca scripts y menús y decodifica", () => {
    const t = htmlATexto(html);
    expect(t).toContain("Estudio & Asociados");
    expect(t).toContain("Trabajamos en la zona norte.");
    expect(t).not.toContain("alert");
    expect(t).not.toContain("Inicio Contacto");
  });
  it("elige enlaces del mismo sitio, los útiles primero, sin imágenes", () => {
    const e = enlacesInternos(html, new URL("https://www.ejemplo.com/")).map((u) => u.pathname);
    expect(e).toEqual(["/servicios", "/preguntas-frecuentes", "/blog/uno"]);
  });
  it("respeta robots.txt: la regla más larga gana", () => {
    const robots = "User-agent: *\nDisallow: /privado\nAllow: /privado/publico";
    expect(robotsPermite(robots, "/servicios")).toBe(true);
    expect(robotsPermite(robots, "/privado/x")).toBe(false);
    expect(robotsPermite(robots, "/privado/publico/a")).toBe(true);
    expect(robotsPermite("User-agent: *\nDisallow: /", "/")).toBe(false);
    expect(robotsPermite("User-agent: otrobot\nDisallow: /", "/")).toBe(true);
  });
});

describe("leerSitio", () => {
  it("no se conecta a una dirección interna, ni siquiera a un servidor local que sí responde", async () => {
    let pedidos = 0;
    const servidor = http.createServer((_, res) => {
      pedidos++;
      res.setHeader("content-type", "text/html");
      res.end("<p>secreto</p>".repeat(100));
    });
    await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
    const { port } = servidor.address() as { port: number };
    await expect(leerSitio(`http://127.0.0.1:${port}/`)).rejects.toMatchObject({ motivo: "invalida" });
    await expect(leerSitio("http://localhost:80")).rejects.toBeInstanceOf(ErrorSitio);
    servidor.close();
    expect(pedidos).toBe(0);
  });
});
