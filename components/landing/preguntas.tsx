import { Icono } from "@/components/ui";
import { botonLanding, Falta, Resalte, Seccion } from "./base";
import { enlaceWhatsApp, PREGUNTAS, WHATSAPP } from "./contenido";

// Preguntas frecuentes: cada respuesta se abre como un globo de chat, igual que la charla del hero.
// Usa <details>: funciona con teclado y lector de pantalla sin JavaScript.
export function Preguntas() {
  return (
    <Seccion
      id="preguntas"
      fondo="blanco"
      etiqueta="Preguntas"
      titulo={
        <>
          Lo que más nos preguntan, <Resalte>sin letra chica.</Resalte>
        </>
      }
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_300px] lg:gap-16">
        <div className="flex flex-col gap-3">
          {PREGUNTAS.map((p) => (
            <details key={p.pregunta} className="pregunta group rounded-3xl bg-fondo px-5 md:px-6">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                {p.pregunta}
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-panel transition group-open:rotate-45 group-open:bg-[var(--sol)]">
                  <Icono nombre="mas" className="size-5" />
                </span>
              </summary>
              <div className="pb-5 pr-2 md:pr-12">
                <p className="globo globo-izq inline-block bg-panel px-4 py-3 text-[15px] leading-relaxed text-tinta shadow-[0_6px_16px_rgba(31,58,52,0.06)]">
                  {p.respuesta || <Falta>{p.falta}</Falta>}
                </p>
              </div>
            </details>
          ))}
        </div>

        {WHATSAPP && (
          <aside className="self-start rounded-3xl bg-realce p-7">
            <p className="titulo text-[22px] leading-tight">¿Te quedó otra duda?</p>
            <p className="mt-2 text-[15px] leading-relaxed text-suave">Escribinos y te respondemos nosotros, no un robot.</p>
            <a href={enlaceWhatsApp()} target="_blank" rel="noopener noreferrer" className={`${botonLanding("tinta")} mt-5 w-full`}>
              Escribinos por WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </aside>
        )}
      </div>
    </Seccion>
  );
}
