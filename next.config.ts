import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // La imagen para compartir lee su tipografía del disco: hay que incluirla en el despliegue.
  outputFileTracingIncludes: { "/opengraph-image": ["./app/poppins-700.woff"] },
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
