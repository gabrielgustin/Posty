import { NextResponse, type NextRequest } from "next/server";
import { plataformaDelHost } from "@/lib/plataforma";

// Marca blanca (lib/plataforma.ts). En el dominio de un revendedor solo existen el ingreso, el panel de las
// cuentas, los enlaces compartidos y la API: todo lo que es de Posty (portada, alta, términos, administración,
// recuperar la clave por mail) manda al ingreso, y el ícono de la pestaña es el del revendedor.
const SOLO_POSTY = /^\/(alta|terminos|privacidad|admin|ingresar\/(recuperar|nueva-clave))(\/|$)/;
const ICONOS = /^\/(favicon\.ico|icon\.svg|apple-icon\.png)$/;

export function proxy(request: NextRequest) {
  const plataforma = plataformaDelHost(request.headers.get("host"));
  if (plataforma.id === "posty") return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname === "/" || SOLO_POSTY.test(pathname)) return NextResponse.redirect(new URL("/ingresar", request.url));
  if (ICONOS.test(pathname)) return NextResponse.rewrite(new URL(`/plataformas/${plataforma.id}/icono.svg`, request.url));
  if (pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (pathname === "/sitemap.xml" || pathname.startsWith("/opengraph-image") || pathname.startsWith("/marca/")) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/((?!_next/).*)",
};
