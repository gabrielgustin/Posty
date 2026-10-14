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

export default async function Imagen() {
  // La tipografía de la marca viaja junto a este archivo (copia de @fontsource/poppins, peso 700).
  const poppins = await readFile(join(process.cwd(), "app", "poppins-700.woff"));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: CREMA,
          color: TINTA,
          padding: "64px 72px",
          fontFamily: "Poppins",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: CORAL,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: TINTA,
              fontSize: 36,
            }}
          >
            P
          </div>
          <div style={{ display: "flex", fontSize: 44 }}>
            post<span style={{ color: CORAL }}>y</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontSize: 84, lineHeight: 1.08, letterSpacing: -2 }}>
            Tu contenido de Instagram,&nbsp;<span style={{ color: CORAL }}>sin vueltas.</span>
          </div>
          <div style={{ display: "flex", fontSize: 32, marginTop: 28, fontWeight: 400, opacity: 0.8 }}>
            Posty arma tu mes de publicaciones, historias y reels.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              background: SOL,
              borderRadius: 999,
              padding: "14px 32px",
              fontSize: 34,
            }}
          >
            Primer mes gratis
          </div>
          <div style={{ display: "flex", fontSize: 30, opacity: 0.75 }}>Sin permanencia · posty.com.ar</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Poppins", data: poppins, weight: 700, style: "normal" }] },
  );
}
