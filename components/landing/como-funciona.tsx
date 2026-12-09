import { Resalte, Seccion } from "./base";
import { NOMBRE } from "./contenido";
import { Revelar } from "./efectos";

const PASOS = [
  {
    titulo: "Cargás tu marca una sola vez",
    texto: "Logo, colores, tipografía y cómo le hablás a tu público.",
  },
  {
    titulo: "Recibís el calendario del mes",
    texto: "Las publicaciones e historias de tu plan, ubicadas día por día.",
  },
  {
    titulo: "Revisás y aprobás",
    texto: "Ves cada pieza como va a quedar en Instagram. Si algo no te cierra, pedís cambios.",
  },
  {
    titulo: "Descargás y publicás",
    texto: `${NOMBRE} te muestra qué toca hoy. Bajás la pieza, copiás el texto y la subís a tu cuenta.`,
  },
];

// Cuatro tarjetas crema con el número grande. La última lleva el punto sol: «hoy toca publicar».
export function ComoFunciona() {
  return (
    <Seccion
      id="como-funciona"
      fondo="blanco"
      escalonado
      etiqueta="Cómo funciona"
      titulo={
        <>
          Tu parte es revisar y publicar. <Resalte>Lo demás llega armado.</Resalte>
        </>
      }
    >
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PASOS.map((paso, i) => (
          <Revelar como="li" retraso={i * 90} key={paso.titulo} className="relative rounded-3xl bg-fondo p-7">
            {i === PASOS.length - 1 && (
              <span aria-hidden className="absolute right-5 top-5 size-4 rounded-full bg-[var(--sol)]" />
            )}
            {/* Número en coral profundo: es texto y tiene que leerse sobre crema. */}
            <span className="titulo block text-[44px] leading-none text-[var(--coral-profundo)]">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-5 text-xl leading-tight tracking-tight">{paso.titulo}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-suave">{paso.texto}</p>
          </Revelar>
        ))}
      </ol>
    </Seccion>
  );
}
