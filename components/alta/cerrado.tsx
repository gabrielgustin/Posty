"use client";

import Link from "next/link";
import { clasesBoton } from "@/components/landing/base";
import { WHATSAPP } from "@/components/landing/contenido";
import { Icono } from "@/components/ui";
import { codigoCompleto, formatearCodigo, mensajeDeEstado, type EstadoInvitacion } from "@/lib/invitaciones";

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] uppercase tracking-widest text-tinta outline-none transition placeholder:normal-case placeholder:tracking-normal placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

const enlaceInvitacion = () =>
  `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hola, quiero una invitación para probar Posty.")}`;

// Pantalla del lanzamiento cerrado: sin invitación válida no se puede crear la cuenta.
export function LanzamientoCerrado({
  estado,
  codigo,
  validando,
  onCodigo,
  onValidar,
  titulo,
}: {
  estado: EstadoInvitacion | "sin-codigo";
  codigo: string;
  validando: boolean;
  onCodigo: (texto: string) => void;
  onValidar: () => void;
  titulo: React.Ref<HTMLHeadingElement>;
}) {
  const noDisponible = estado === "no-disponible";
  const hayError = estado !== "sin-codigo";
  return (
    <section className="mt-4 md:mt-8">
      <h1 ref={titulo} tabIndex={-1} className="text-balance text-2xl tracking-tight outline-none md:text-[32px] md:leading-[1.15]">
        {noDisponible ? "El alta no está disponible" : "Lanzamiento cerrado"}
      </h1>
      <p
        role={hayError ? "alert" : undefined}
        className={`mt-3 text-[16px] leading-relaxed ${hayError ? "rounded-xl bg-[var(--coral)]/15 px-4 py-3 text-tinta" : "text-suave"}`}
      >
        {mensajeDeEstado(estado)}
      </p>

      {!noDisponible && (
        <form
          className="mt-8 max-w-md"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (codigoCompleto(codigo) && !validando) onValidar();
          }}
        >
          <label className="block text-sm font-medium">
            Tu código de invitación
            <input
              className={CAMPO}
              value={codigo}
              onChange={(e) => onCodigo(formatearCodigo(e.target.value))}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXXX-XXXXX"
            />
          </label>
          <button
            type="submit"
            disabled={!codigoCompleto(codigo) || validando}
            className={`${clasesBoton("primario")} mt-4 w-full disabled:opacity-60 sm:w-auto`}
          >
            {validando ? "Revisando…" : "Usar mi invitación"}
            <Icono nombre="flecha" className="size-4" />
          </button>
        </form>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        {WHATSAPP && (
          <a
            href={enlaceInvitacion()}
            target="_blank"
            rel="noopener noreferrer"
            className={`${clasesBoton("secundario")} w-full sm:w-auto`}
          >
            Pedir una invitación por WhatsApp
          </a>
        )}
        <Link href="/ingresar" className="toque gap-1 text-sm text-suave transition hover:text-tinta">
          ¿Ya tenés cuenta? <span className="font-semibold text-tinta">Ingresá</span>
        </Link>
      </div>
    </section>
  );
}
