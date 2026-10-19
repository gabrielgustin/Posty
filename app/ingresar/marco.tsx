import Link from "next/link";
import "@/components/landing/landing.css";

// Marco de las pantallas de ingreso: logo, tarjeta con título y enlace para volver.
export function Marco({
  titulo,
  texto,
  volver = { href: "/ingresar", nombre: "Volver a iniciar sesión" },
  children,
}: {
  titulo: string;
  texto: string;
  volver?: { href: string; nombre: string };
  children: React.ReactNode;
}) {
  return (
    <main className="landing grid min-h-dvh grid-cols-[minmax(0,1fr)] place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" aria-label="Posty, volver al inicio" className="toque inline-flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-9 w-auto" />
        </Link>

        <div className="mt-8 rounded-3xl border border-linea bg-panel p-7 md:p-9">
          <h1 className="text-2xl tracking-tight">{titulo}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-suave">{texto}</p>
          {children}
        </div>

        <p className="mt-6 text-center text-sm text-suave">
          <Link href={volver.href} className="toque underline underline-offset-4 transition hover:text-tinta">
            {volver.nombre}
          </Link>
        </p>
      </div>
    </main>
  );
}
