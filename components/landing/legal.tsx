import Link from "next/link";
import { Falta } from "./base";
import { enlaceWhatsApp, NOMBRE, WHATSAPP } from "./contenido";

// Cuerpo común de las páginas legales (Términos y Privacidad).
export function PaginaLegal({
  titulo,
  actualizado,
  children,
}: {
  titulo: string;
  actualizado: string;
  children: React.ReactNode;
}) {
  return (
    <div className="landing min-h-dvh">
      <header className="border-b border-linea">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label={`${NOMBRE}, volver al inicio`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} className="h-8 w-auto" />
          </Link>
          <Link href="/" className="text-sm text-suave underline underline-offset-4 hover:text-tinta">
            Volver al inicio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        <p
          role="note"
          className="mb-8 rounded-2xl bg-[var(--sol)]/40 px-4 py-3 text-sm leading-relaxed"
        >
          <strong>Borrador para revisión.</strong> Este texto es una base de trabajo: debe revisarlo un abogado y completarse
          con los datos de la empresa antes de usarse con clientes. Lo que falta está marcado en amarillo.
        </p>
        <h1 className="text-3xl tracking-tight md:text-4xl">{titulo}</h1>
        <p className="mt-2 text-sm text-suave">Última actualización: {actualizado}</p>
        <div className="mt-8 flex flex-col gap-8 text-[16px] leading-relaxed">{children}</div>

        <nav className="mt-14 flex flex-wrap gap-x-6 gap-y-2 border-t border-linea pt-6 text-sm text-suave">
          <Link href="/terminos" className="underline underline-offset-4 hover:text-tinta">
            Términos y condiciones
          </Link>
          <Link href="/privacidad" className="underline underline-offset-4 hover:text-tinta">
            Política de privacidad
          </Link>
          {WHATSAPP && (
            <a
              href={enlaceWhatsApp()}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-tinta"
            >
              Consultas por WhatsApp
            </a>
          )}
        </nav>
      </main>
    </div>
  );
}

export function Apartado({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl tracking-tight">{titulo}</h2>
      <div className="mt-3 flex flex-col gap-3 text-suave [&_strong]:text-tinta [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-tinta/40 [&_li]:mt-1.5">
        {children}
      </div>
    </section>
  );
}

export { Falta };
