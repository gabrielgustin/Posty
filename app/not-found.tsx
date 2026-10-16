import Link from "next/link";

// Página para direcciones que no existen, con la marca de Posty y en castellano.
export default function NoEncontrada() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-16 text-center">
      <div className="max-w-md">
        <p className="font-titulo text-sm font-bold text-suave">Error 404</p>
        <h1 className="mt-2 font-titulo text-3xl font-bold text-tinta">No encontramos esta página</h1>
        <p className="mt-3 text-suave">Puede que la dirección esté mal escrita o que la página ya no exista.</p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-coral px-6 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
