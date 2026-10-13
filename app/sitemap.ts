import type { MetadataRoute } from "next";
import { urlPublica } from "@/lib/sitio";

// Solo las páginas públicas. Los paneles de las cuentas no se listan.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: urlPublica("/"), changeFrequency: "monthly", priority: 1 },
    { url: urlPublica("/alta"), changeFrequency: "monthly", priority: 0.8 },
    { url: urlPublica("/terminos"), changeFrequency: "yearly", priority: 0.3 },
    { url: urlPublica("/privacidad"), changeFrequency: "yearly", priority: 0.3 },
  ];
}
