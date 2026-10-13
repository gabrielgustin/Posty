import Link from "next/link";

// Lugar reservado para la inscripción de nuevas cuentas (alta, plan y pago).
// En la demo las cuentas ya vienen creadas.
export default function Alta() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium text-suave">Posty</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Sumá tu marca</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-suave">
        Acá va a estar la inscripción: cada negocio crea su espacio, elige su plan, carga su marca y empieza a
        recibir su calendario mensual. Todavía no está disponible en esta demo.
      </p>
      <Link
        href="/cambel/calendario"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl bg-tinta px-5 text-sm font-medium text-fondo"
      >
        Volver a la demo
      </Link>
    </main>
  );
}
