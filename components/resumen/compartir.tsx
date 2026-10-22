"use client";

import { useEffect, useState } from "react";
import { Confirmacion } from "@/components/confirmacion";
import { usePlataforma } from "@/components/plataforma";
import { Boton, CAMPO, Icono, Tarjeta } from "@/components/ui";
import { apagarEnlace, crearEnlace, leerEnlace, puedeCompartir, urlDelEnlace } from "@/lib/enlace-resumen";

// Tarjeta del Resumen para compartir el plan con otra persona mediante un enlace secreto (sin cuenta ni clave).
export function Compartir({ cuentaId }: { cuentaId: string }) {
  const plataforma = usePlataforma();
  const [token, setToken] = useState<string | null | undefined>(undefined); // undefined = cargando
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [confirmar, setConfirmar] = useState<"cambiar" | "apagar" | null>(null);

  useEffect(() => {
    if (!puedeCompartir) return;
    let vivo = true;
    void leerEnlace(cuentaId).then((t) => vivo && setToken(t));
    return () => {
      vivo = false;
    };
  }, [cuentaId]);

  if (!puedeCompartir || token === undefined) return null;

  async function hacer(accion: () => Promise<string | null>) {
    setOcupado(true);
    setError("");
    try {
      setToken(await accion());
      setConfirmar(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos completar la acción. Probá de nuevo.");
    }
    setOcupado(false);
  }

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      setError("No pudimos copiarlo: seleccioná el enlace y copialo a mano.");
    }
  }

  const url = token ? urlDelEnlace(token, plataforma.id === "posty" ? undefined : plataforma.dominio) : "";
  return (
    <Tarjeta className="p-5 md:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-realce text-coral-profundo">
          <Icono nombre="enviar" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-titulo text-lg font-bold tracking-tight">Compartir este plan</h2>
          <p className="mt-1 text-sm text-suave">
            {token
              ? "Cualquier persona con este enlace puede ver tu plan de contenido, sin crear cuenta. No se muestra en buscadores."
              : "Armá un enlace para mostrar tu plan a otra persona: ve las piezas, sus textos y las fechas, sin crear cuenta."}
          </p>
          {token ? (
            <>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input readOnly value={url} aria-label="Enlace para compartir" onFocus={(e) => e.currentTarget.select()} className={`${CAMPO} min-w-0 flex-1`} />
                <Boton variante="primario" onClick={() => copiar(url)} className="shrink-0">
                  <Icono nombre={copiado ? "check" : "copiar"} className="size-4" />
                  {copiado ? "Copiado" : "Copiar enlace"}
                </Boton>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center font-medium underline underline-offset-4">
                  Verlo como lo ve la otra persona
                </a>
                <button type="button" onClick={() => setConfirmar("cambiar")} className="min-h-10 text-suave underline underline-offset-4 hover:text-tinta">
                  Cambiar enlace
                </button>
                <button type="button" onClick={() => setConfirmar("apagar")} className="min-h-10 text-suave underline underline-offset-4 hover:text-tinta">
                  Dejar de compartir
                </button>
              </div>
            </>
          ) : (
            <div className="mt-3">
              <Boton variante="primario" disabled={ocupado} onClick={() => hacer(() => crearEnlace(cuentaId))}>
                {ocupado ? "Creando…" : "Crear enlace para compartir"}
              </Boton>
            </div>
          )}
          {error && !confirmar && (
            <p role="alert" className="mt-3 text-sm text-tinta">
              {error}
            </p>
          )}
        </div>
      </div>

      {confirmar === "cambiar" && (
        <Confirmacion
          titulo="¿Cambiar el enlace?"
          confirmar="Sí, cambiarlo"
          cancelar="No, dejarlo como está"
          icono="rehacer"
          ocupado={ocupado}
          error={error}
          onCerrar={() => {
            setConfirmar(null);
            setError("");
          }}
          onConfirmar={() => hacer(() => crearEnlace(cuentaId))}
        >
          <p>Se crea un enlace nuevo y el anterior deja de funcionar. Vas a tener que mandarle el nuevo a quien quieras que lo siga viendo.</p>
        </Confirmacion>
      )}
      {confirmar === "apagar" && (
        <Confirmacion
          titulo="¿Dejar de compartir?"
          confirmar="Sí, dejar de compartir"
          cancelar="No, seguir compartiendo"
          icono="candado"
          ocupado={ocupado}
          error={error}
          onCerrar={() => {
            setConfirmar(null);
            setError("");
          }}
          onConfirmar={() => hacer(async () => (await apagarEnlace(cuentaId), null))}
        >
          <p>El enlace deja de funcionar enseguida: quien lo tenga ya no podrá ver tu plan. Más adelante podés crear uno nuevo.</p>
        </Confirmacion>
      )}
    </Tarjeta>
  );
}
