"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { alAbrirseRecuperacion, cambiarClave, cuentaDeLaSesion, hayBaseDeDatos, haySesion } from "@/lib/auth";
import { validarClaveNueva } from "@/lib/clave";
import { clasesBoton } from "@/components/landing/base";

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] text-tinta outline-none transition placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

type Fase = "revisando" | "lista" | "vencido";

export function FormularioNuevaClave() {
  const [fase, setFase] = useState<Fase>(hayBaseDeDatos ? "revisando" : "vencido");
  const [enCurso, setEnCurso] = useState(false);
  const [aviso, setAviso] = useState("");

  // El enlace del email abre una sesión de recuperación: se espera el aviso del cliente y, si el enlace
  // ya se leyó antes de llegar acá, se confirma con la sesión. Si no aparece ninguna, el enlace venció.
  useEffect(() => {
    if (!hayBaseDeDatos) return;
    let vigente = true;
    const quitar = alAbrirseRecuperacion(() => vigente && setFase("lista"));
    const espera = setTimeout(async () => {
      const hay = await haySesion().catch(() => false);
      if (vigente) setFase((f) => (f === "lista" ? f : hay ? "lista" : "vencido"));
    }, 1500);
    return () => {
      vigente = false;
      clearTimeout(espera);
      quitar();
    };
  }, []);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const clave = String(datos.get("clave") ?? "");
    const repetida = String(datos.get("repetida") ?? "");
    const v = validarClaveNueva(clave, repetida);
    if (!v.ok) {
      setAviso(
        v.motivo === "corta"
          ? "La contraseña tiene que tener al menos 8 caracteres."
          : "Las dos contraseñas no coinciden. Escribilas de nuevo.",
      );
      return;
    }
    setAviso("");
    setEnCurso(true);
    try {
      if (!(await cambiarClave(clave))) {
        setAviso("No pudimos guardar la contraseña. Probá con otra o pedí un enlace nuevo.");
        setEnCurso(false);
        return;
      }
      const cuenta = await cuentaDeLaSesion().catch(() => null);
      // Carga completa a propósito: así no queda en memoria nada de la sesión anterior.
      window.location.href = cuenta ? `/${cuenta}/calendario` : "/ingresar";
    } catch {
      setAviso("No pudimos guardar la contraseña. Probá de nuevo en un rato.");
      setEnCurso(false);
    }
  }

  if (fase === "revisando") {
    return (
      <p role="status" className="mt-8 text-sm text-suave">
        Verificando tu enlace…
      </p>
    );
  }

  if (fase === "vencido") {
    return (
      <div className="mt-8 flex flex-col gap-4">
        <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
          Este enlace ya no sirve: venció o ya se usó. Pedí uno nuevo y probá de nuevo.
        </p>
        <Link href="/ingresar/recuperar" className={`${clasesBoton("primario")} w-full`}>
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="mt-8 flex flex-col gap-5">
      <label className="block text-sm font-medium">
        Nueva contraseña
        <input name="clave" type="password" autoComplete="new-password" minLength={8} required className={CAMPO} />
      </label>
      <label className="block text-sm font-medium">
        Repetí la contraseña
        <input name="repetida" type="password" autoComplete="new-password" minLength={8} required className={CAMPO} />
      </label>
      {aviso && (
        <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
          {aviso}
        </p>
      )}
      <button type="submit" disabled={enCurso} className={`${clasesBoton("primario")} w-full disabled:opacity-60`}>
        {enCurso ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
