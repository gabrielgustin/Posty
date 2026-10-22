"use client";

import Link from "next/link";
import { Compartir } from "@/components/resumen/compartir";
import { PaginaResumen } from "@/components/resumen/pagina";
import { useEstudio } from "@/components/proveedor-datos";
import { Encabezado, Tarjeta } from "@/components/ui";
import { armarResumen } from "@/lib/resumen";

// Resumen del panel: el plan de contenido de la cuenta en una página, más la tarjeta para compartirlo con un enlace.
export function Resumen() {
  const { listo, estudio, piezas } = useEstudio();
  if (!listo || !estudio) return null;
  const hayPlan = armarResumen(piezas, "").total > 0;

  return (
    <>
      <Encabezado titulo="Resumen" descripcion="Todo tu plan de contenido de un vistazo: qué se publica, cuándo y con qué texto." />
      {hayPlan ? (
        <div className="flex flex-col gap-4 md:gap-5">
          <Compartir cuentaId={estudio.id} />
          <PaginaResumen estudio={estudio} piezas={piezas} />
        </div>
      ) : (
        <Tarjeta className="p-6 text-center">
          <p className="text-[15px] text-suave">Todavía no hay piezas en tu plan.</p>
          <Link href={`/${estudio.slug}/calendario`} className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">
            Armar el mes en el Calendario
          </Link>
        </Tarjeta>
      )}
    </>
  );
}
