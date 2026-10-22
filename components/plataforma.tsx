"use client";

import { createContext, useContext } from "react";
import { PLATAFORMAS, type IdPlataforma, type Plataforma } from "@/lib/plataforma";

// Plataforma según el dominio (marca blanca). El servidor la decide y la pasa con ProveedorPlataforma;
// sin proveedor (landing, admin) es Posty.
const Contexto = createContext<IdPlataforma>("posty");

export function ProveedorPlataforma({ id, children }: { id: IdPlataforma; children: React.ReactNode }) {
  return <Contexto.Provider value={id}>{children}</Contexto.Provider>;
}

export function usePlataforma(): Plataforma {
  return PLATAFORMAS[useContext(Contexto)];
}

// Logo de la plataforma. Posty cambia solo a su versión sobre fondo oscuro; un revendedor sin logo muestra su nombre.
export function LogoPlataforma({ solo = false, className = "" }: { solo?: boolean; className?: string }) {
  const p = usePlataforma();
  if (p.id !== "posty") {
    if (p.logo) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={p.logo} alt={p.nombre} className={className} />;
    }
    return solo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/plataformas/${p.id}/icono.svg`} alt={p.nombre} className={className} />
    ) : (
      <span className={`${className} inline-flex items-center font-titulo text-2xl font-bold tracking-tight text-tinta`}>{p.nombre}</span>
    );
  }
  const claro = solo ? "/marca/logo/posty-isotipo.svg" : "/marca/logo/posty-logo-horizontal.svg";
  const oscuro = solo ? "/marca/logo/posty-isotipo.svg" : "/marca/logo/posty-logo-horizontal-fondo-oscuro.svg";
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={claro} alt="Posty" className={`${className} dark:hidden`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={oscuro} alt="" aria-hidden className={`${className} hidden dark:block`} />
    </>
  );
}
