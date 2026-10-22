// Plataformas (marca blanca). Posty es la propia; cada revendedor muestra la app con su nombre y su dominio,
// sin rastros de Posty. Las cuentas de un revendedor llevan perfil.revendedor = id (lo fija solo /admin).
// Para sumar un revendedor: agregarlo acá, apuntar su dominio a Vercel y sumarlo al proyecto.

export type IdPlataforma = "posty" | "tucontenido";

export type Plataforma = {
  id: IdPlataforma;
  nombre: string;
  dominio: string;
  // Sin logo propio se muestra el nombre escrito.
  logo?: string;
};

export const PLATAFORMAS: Record<IdPlataforma, Plataforma> = {
  posty: { id: "posty", nombre: "Posty", dominio: "www.posty.com.ar", logo: "/marca/logo/posty-logo-horizontal.svg" },
  tucontenido: { id: "tucontenido", nombre: "Tu Contenido", dominio: "tucontenido.com.ar" },
};

export const REVENDEDORES = (Object.keys(PLATAFORMAS) as IdPlataforma[]).filter((id) => id !== "posty");

// Qué plataforma corresponde a una dirección. `tucontenido.localhost` sirve para probar en la compu.
export function plataformaDelHost(host?: string | null): Plataforma {
  const limpio = (host ?? "").toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
  const id = REVENDEDORES.find((r) => limpio === PLATAFORMAS[r].dominio.replace(/^www\./, "") || limpio === `${r}.localhost`);
  return PLATAFORMAS[id ?? "posty"];
}

export function plataformaDeCuenta(revendedor?: string | null): Plataforma {
  return PLATAFORMAS[REVENDEDORES.find((r) => r === revendedor) ?? "posty"];
}

// Metadatos (título, ícono, vista previa al compartir) de un revendedor; Posty usa los de app/layout.tsx.
export function metadatosDe(p: Plataforma) {
  if (p.id === "posty") return {};
  const icono = `/plataformas/${p.id}/icono.svg`;
  return {
    title: { default: p.nombre, template: `%s · ${p.nombre}` },
    description: `Tu contenido para redes, listo para revisar, aprobar y publicar.`,
    icons: { icon: icono, apple: icono, shortcut: icono },
    openGraph: { title: p.nombre, siteName: p.nombre, images: [] },
    robots: { index: false, follow: false },
  };
}

// Cambia la palabra "Posty" de un texto por el nombre de la plataforma.
export const conNombre = (texto: string, p: Plataforma) => (p.id === "posty" ? texto : texto.replaceAll("Posty", p.nombre));
