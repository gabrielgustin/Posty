import { Icono } from "@/components/ui";
import { Seccion } from "./base";
import { Revelar } from "./efectos";
import { NOMBRE } from "./contenido";

const PASOS = [
  {
    icono: "perfil",
    titulo: "Cargás tu marca una sola vez",
    texto: "Logo, colores, tipografía y cómo le hablás a tu público.",
  },
  {
    icono: "calendario",
    titulo: "Recibís el calendario del mes",
    texto: "Las publicaciones e historias de tu plan, ubicadas día por día.",
  },
  {
    icono: "aprobar",
    titulo: "Revisás y aprobás",
    texto: "Ves cada pieza como va a quedar en Instagram. Si algo no te cierra, pedís cambios.",
  },
  {
    icono: "entrega",
    titulo: "Descargás y publicás",
    texto: `${NOMBRE} te muestra qué toca hoy. Bajás la pieza, copiás el texto y la subís a tu cuenta.`,
  },
];

export function ComoFunciona() {
  return (
    <Seccion
      id="como-funciona"
      banda
      escalonado
      titulo="Cómo funciona"
      bajada="Tu parte es revisar y publicar. Lo demás llega armado."
    >
      <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {PASOS.map((paso, i) => (
          <Revelar como="li" retraso={i * 90} key={paso.titulo} className="border-t border-linea pt-6">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-xl bg-[var(--coral)]/15">
                <Icono nombre={paso.icono} />
              </span>
              <span className="text-sm font-medium tabular-nums text-suave">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="mt-5 text-lg tracking-tight">{paso.titulo}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-suave">{paso.texto}</p>
          </Revelar>
        ))}
      </ol>
    </Seccion>
  );
}
