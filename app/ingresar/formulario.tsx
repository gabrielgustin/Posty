"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { verificarAcceso } from "@/lib/accesos";
import { clasesBoton } from "@/components/landing/base";
import { ingresar, type EstadoIngreso } from "./actions";

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] text-tinta outline-none transition placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

export function Formulario() {
  const [estado, accion, enCurso] = useActionState<EstadoIngreso, FormData>(ingresar, null);
  const router = useRouter();
  const [buscando, setBuscando] = useState(false);

  // Primero se prueba con las cuentas creadas en este navegador (lib/accesos.ts); si ninguna
  // coincide, el servidor decide (cuenta de demostración y administración).
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setBuscando(true);
    const slug = await verificarAcceso(String(datos.get("usuario") ?? ""), String(datos.get("clave") ?? ""));
    if (slug) {
      router.push(`/${slug}/calendario`);
      return;
    }
    setBuscando(false);
    startTransition(() => accion(datos));
  }

  return (
    <form onSubmit={enviar} className="mt-8 flex flex-col gap-5">
      <label className="block text-sm font-medium">
        Usuario o email
        <input
          name="usuario"
          defaultValue={estado?.usuario ?? ""}
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className={CAMPO}
        />
      </label>
      <label className="block text-sm font-medium">
        Contraseña
        <input name="clave" type="password" autoComplete="current-password" required className={CAMPO} />
      </label>

      {estado?.error && (
        <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
          {estado.error}
        </p>
      )}

      <button type="submit" disabled={enCurso || buscando} className={`${clasesBoton("primario")} w-full disabled:opacity-60`}>
        {enCurso || buscando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
