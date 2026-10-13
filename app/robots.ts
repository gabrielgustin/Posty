import type { MetadataRoute } from "next";
import { urlPublica } from "@/lib/sitio";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/alta"], disallow: ["/api/", "/ingresar", "/admin"] },
    sitemap: urlPublica("/sitemap.xml"),
  };
}
