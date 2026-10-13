import { Icono } from "@/components/ui";
import { Falta, Seccion } from "./base";
import { PREGUNTAS } from "./contenido";

export function Preguntas() {
  return (
    <Seccion id="preguntas" banda titulo="Preguntas frecuentes">
      <div className="max-w-3xl border-t border-linea">
        {PREGUNTAS.map((p) => (
          <details key={p.pregunta} className="group border-b border-linea">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
              {p.pregunta}
              <Icono nombre="mas" className="size-5 shrink-0 text-suave transition group-open:rotate-45" />
            </summary>
            <div className="pb-6 pr-9 text-[15px] leading-relaxed text-suave">
              {p.respuesta || <Falta>{p.falta}</Falta>}
            </div>
          </details>
        ))}
      </div>
    </Seccion>
  );
}
