// Dominio público de Posty. Todas las direcciones absolutas (enlaces para compartir,
// metadatos, sitemap) salen de acá; dentro de la app se navega con rutas relativas.
export const SITIO = "https://www.posty.com.ar";

// Dirección pública de una ruta de la app. Ej.: urlPublica("/cambel/calendario").
export function urlPublica(ruta = "/") {
  return `${SITIO}${ruta.startsWith("/") ? ruta : `/${ruta}`}`;
}

// Misma dirección sin el protocolo, para mostrarla en pantalla. Ej.: "www.posty.com.ar/cambel".
export function urlCorta(ruta = "/") {
  return urlPublica(ruta).replace(/^https?:\/\//, "").replace(/\/$/, "");
}
