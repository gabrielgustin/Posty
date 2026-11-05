import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // La imagen para compartir lee su tipografía del disco: hay que incluirla en el despliegue.
  outputFileTracingIncludes: { "/opengraph-image": ["./app/poppins-700.woff"] },
  // Cabeceras de seguridad básicas. Sin CSP a propósito: las piezas usan estilos y fuentes en línea y una política
  // mal calibrada rompería el panel (shortcut: agregarla con pruebas en un entorno de vista previa).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
