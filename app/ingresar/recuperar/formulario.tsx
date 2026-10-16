"use client";

import { useState } from "react";
import { hayBaseDeDatos, pedirRecuperacion } from "@/lib/auth";
import { clasesBoton } from "@/components/landing/base";

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] text-tinta outline-none transition placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

export function FormularioRecuperar() {
  const [enCurso, setEnCurso] = useState(false);
  const [listo, setListo] = useState(false);
  const [aviso, setAviso] = useState("");

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email.includes("@")) {
      setAviso("Revisá que el email esté bien escrito.");
      return;
    }
    setAviso("");
    setEnCurso(true);
    try {
      const r = await pedirRecuperacion(email);
      if (r === "enviado") setListo(true);
      else if (r === "demasiados") setAviso("Pediste varios enlaces seguidos. Esperá unos minutos y probá de nuevo.");
      else setAviso("No pudimos enviar el enlace ahora. Probá de nuevo en un rato.");
    } catch {
      setAviso("No pudimos enviar el enlace ahora. Probá de nuevo en un rato.");
    } finally {
      setEnCurso(false);
    }
  }

  if (!hayBaseDeDatos) {
    return (
      <p role="status" className="mt-8 rounded-xl bg-realce px-4 py-3 text-sm">
        Recuperar la contraseña está disponible solo para cuentas con email.
      </p>
    );
  }

  if (listo) {
    return (
      <p role="status" className="mt-8 rounded-xl bg-realce px-4 py-3 text-sm leading-relaxed">
        Si el email está registrado, te mandamos un enlace para elegir una nueva contraseña. Revisá también la carpeta de spam.
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className="mt-8 flex flex-col gap-5">
      <label className="block text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required className={CAMPO} />
      </label>
      {aviso && (
        <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
          {aviso}
        </p>
      )}
      <button type="submit" disabled={enCurso} className={`${clasesBoton("primario")} w-full disabled:opacity-60`}>
        {enCurso ? "Enviando…" : "Mandar enlace"}
      </button>
    </form>
  );
}
