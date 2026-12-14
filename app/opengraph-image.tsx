import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Imagen que se ve al compartir el link de Posty (WhatsApp, Instagram, redes). Usa la marca de Posty:
// Crema de fondo, Tinta para el texto y Coral para el acento; el texto sobre Coral va en Tinta.
export const alt = "Posty · Tu contenido de Instagram, sin vueltas. Primer mes gratis.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREMA = "#FFF6EC";
const TINTA = "#1F3A34";
const CORAL = "#FF6B4A";
const SOL = "#FFC857";

const CORAL_PROFUNDO = "#BA4E36";

// Globo de chat como los del hero: esquina inferior más cerrada del lado de quien habla.
function Globo({ texto, fondo, lado, borde, tilde }: { texto: string; tilde?: boolean; fondo: string; lado: "izq" | "der"; borde?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignSelf: lado === "izq" ? "flex-start" : "flex-end",
        background: fondo,
        color: TINTA,
        fontSize: 30,
        padding: "18px 26px",
        borderRadius: 26,
        borderBottomLeftRadius: lado === "izq" ? 6 : 26,
        borderBottomRightRadius: lado === "der" ? 6 : 26,
        border: borde ? "2px solid #EADFD2" : "none",
        boxShadow: "0 12px 30px rgba(31,58,52,0.12)",
        alignItems: "center",
        gap: 12,
        whiteSpace: "nowrap",
      }}
    >
      {texto}
      {/* La tipografía no trae el signo ✓: va dibujado. */}
      {tilde && (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={TINTA} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </div>
  );
}

// En Vercel se lee del disco; en Cloudflare Workers no hay disco: se pide a los archivos públicos (ASSETS).
async function leer(rutaPublica: string, rutaDisco: string[]): Promise<Buffer> {
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const assets = (env as unknown as { ASSETS: { fetch: (r: Request) => Promise<Response> } }).ASSETS;
    const r = await assets.fetch(new Request(new URL(rutaPublica, "https://assets.local")));
    if (!r.ok) throw new Error(`No se encontró ${rutaPublica}`);
    return Buffer.from(await r.arrayBuffer());
  }
  return readFile(join(process.cwd(), ...rutaDisco));
}

export default async function Imagen() {
  // La tipografía de la marca viaja junto a este archivo (copia de @fontsource/poppins, peso 700; otra copia en public/marca para Cloudflare).
  const poppins = await leer("/marca/poppins-700.woff", ["app", "poppins-700.woff"]);
  const logo = await leer("/marca/logo/posty-logo-horizontal.svg", ["public", "marca", "logo", "posty-logo-horizontal.svg"]);
  const logoUrl = `data:image/svg+xml;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: CREMA,
          color: TINTA,
          fontFamily: "Poppins",
          overflow: "hidden",
        }}
      >
        {/* Banda sol arriba, como en la página. */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 14, background: SOL, display: "flex" }} />
        <div
          style={{ position: "absolute", right: -90, top: 70, width: 470, height: 470, borderRadius: 999, background: SOL, display: "flex" }}
        />

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 60px 72px", width: 720 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} height={64} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 82, lineHeight: 1.04, letterSpacing: -2.5 }}>
              <span>Tu contenido</span>
              <span>de Instagram,</span>
              <span style={{ color: CORAL_PROFUNDO }}>sin vueltas.</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ display: "flex", background: CORAL, color: TINTA, borderRadius: 999, padding: "14px 30px", fontSize: 32 }}>
              Primer mes gratis
            </div>
            <div style={{ display: "flex", fontSize: 28, opacity: 0.75 }}>posty.com.ar</div>
          </div>
        </div>

        <div style={{ position: "absolute", right: 56, top: 150, width: 440, display: "flex", flexDirection: "column", gap: 26 }}>
          <Globo texto="¿Qué publico hoy?" fondo={CORAL} lado="izq" />
          <Globo texto="Ya está armado. Revisalo." fondo="#FFFFFF" lado="der" borde />
          <Globo texto="Aprobado" fondo={CREMA} lado="izq" borde tilde />
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Poppins", data: poppins, weight: 700, style: "normal" }] },
  );
}
