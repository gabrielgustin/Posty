import Link from "next/link";

// Lugar reservado para la inscripción de nuevas cuentas (alta, plan y pago).
// En la demo las cuentas ya vienen creadas.
export default function Alta() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-12 w-auto self-start" />
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Sumá tu marca</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-suave">
        Acá va a estar la inscripción: cada negocio crea su espacio, elige su plan, carga su marca y empieza a
        recibir su calendario mensual. Todavía no está disponible en esta demo.
      </p>
      <Link
        href="/cambel/calendario"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl bg-coral px-5 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
      >
        Volver a la demo
      </Link>
    </main>
  );
}
