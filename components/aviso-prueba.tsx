"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { avisoDePrueba, fechaLarga } from "@/lib/mp/aviso";
import { cobroDisponible, estadoDeLaSuscripcion } from "@/lib/mp/cliente";
import type { Estudio } from "@/lib/tipos";

const DIA_MS = 86_400_000;
const hoyArgentina = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

// Recordatorio del panel para quien está en prueba y todavía no autorizó el débito automático. Se vuelve más
// urgente a medida que se acerca el fin de la prueba. No aparece en las marcas extra (se cobran con la principal).
export function AvisoPrueba({ estudio }: { estudio: Estudio }) {
  const [autorizada, setAutorizada] = useState<boolean | null>(null);
  const aplica = cobroDisponible && estudio.estado === "prueba" && !(estudio.grupo && estudio.grupo !== estudio.id);

  useEffect(() => {
    if (!aplica) return;
    let vivo = true;
    void estadoDeLaSuscripcion(estudio.id, true).then((d) => vivo && setAutorizada(d?.estado === "autorizada"));
    return () => {
      vivo = false;
    };
  }, [aplica, estudio.id]);

  if (!aplica || autorizada === null || !estudio.pruebaHasta) return null;
  const aviso = avisoDePrueba(estudio.pruebaHasta, estudio.estado, autorizada, hoyArgentina());
  if (!aviso) return null;

  const texto =
    aviso.nivel === "vencida"
      ? `Tu prueba terminó. Activá el débito antes del ${fechaLarga(new Date(Date.parse(estudio.pruebaHasta) + 3 * DIA_MS).toISOString().slice(0, 10))} para que no se pause tu cuenta.`
      : aviso.nivel === "urgente"
        ? `Te ${aviso.dias === 1 ? "queda 1 día" : `quedan ${aviso.dias} días`} de prueba. Activá el débito para no cortar tu contenido: no se cobra nada hasta el ${fechaLarga(estudio.pruebaHasta)}.`
        : `Tu prueba gratis termina el ${fechaLarga(estudio.pruebaHasta)}. Activá el débito para no cortar tu contenido.`;

  return (
    <div role="status" className={`mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl px-4 py-3 text-sm text-tinta ${aviso.nivel === "suave" ? "bg-realce" : "bg-coral"}`}>
      <span className="min-w-0 flex-1 basis-60">{texto}</span>
      <Link href={`/${estudio.id}/ajustes#cobro`} className="toque w-full justify-center rounded-full bg-tinta px-4 font-bold text-fondo sm:w-auto">
        Activar
      </Link>
    </div>
  );
}
