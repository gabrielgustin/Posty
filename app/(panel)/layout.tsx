import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ProveedorDatos } from "@/components/proveedor-datos";
import { ProveedorPlataforma } from "@/components/plataforma";
import { metadatosDe, plataformaDelHost } from "@/lib/plataforma";

const plataformaActual = async () => plataformaDelHost((await headers()).get("host"));

export async function generateMetadata(): Promise<Metadata> {
  return metadatosDe(await plataformaActual());
}

// Todo lo que vive en el panel de las cuentas comparte los datos cargados.
// La landing y la página de alta quedan fuera de este layout.
// El dominio se lee al pedir la página (marca blanca): va dentro de Suspense para que el resto se siga prerenderizando.
async function ConPlataforma({ children }: { children: React.ReactNode }) {
  const { id } = await plataformaActual();
  return <ProveedorPlataforma id={id}>{children}</ProveedorPlataforma>;
}

export default function LayoutPanel({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <ConPlataforma>
        <ProveedorDatos>{children}</ProveedorDatos>
      </ConPlataforma>
    </Suspense>
  );
}
