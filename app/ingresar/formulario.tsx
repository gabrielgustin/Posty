"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { verificarAcceso } from "@/lib/accesos";
import {
  completarAltaPendiente,
  cuentaDeLaSesion,
  esAdministrador,
  hayBaseDeDatos,
  iniciarSesionConEmail,
  tokenDeSesion,
} from "@/lib/auth";
import { clasesBoton } from "@/components/landing/base";
import { abrirAdminConSesion, ingresar, type EstadoIngreso } from "./actions";

const CAMPO =
  "mt-2 w-full rounded-xl border border-linea bg-panel px-4 py-3 text-[16px] text-tinta outline-none transition placeholder:text-suave/70 focus:border-tinta/50 focus:ring-4 focus:ring-tinta/10";

// `recuperar`: en el dominio de un revendedor no hay recuperación por mail (la clave la cambia la administración).
export function Formulario({ recuperar = true }: { recuperar?: boolean }) {
  const [estado, accion, enCurso] = useActionState<EstadoIngreso, FormData>(ingresar, null);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");
  const formulario = useRef<HTMLFormElement>(null);

  // Next conserva la pantalla al navegar: si alguien sale y vuelve a "Iniciar sesión", el
  // formulario tiene que estar vacío y listo, no con el "Entrando…" de la vez anterior.
  useEffect(() => {
    const limpiar = formulario.current;
    return () => {
      setBuscando(false);
      setAviso("");
      limpiar?.reset();
    };
  }, []);

  // Primero se prueba con las cuentas creadas en este navegador (lib/accesos.ts); si ninguna
  // coincide, el servidor decide (cuenta de demostración y administración).
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setBuscando(true);
    const slug = await verificarAcceso(String(datos.get("usuario") ?? ""), String(datos.get("clave") ?? ""));
    if (slug) {
      // Carga completa a propósito: así no queda en memoria nada de la sesión anterior.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/${slug}/calendario`;
      return;
    }

    // Con la base configurada, un email se prueba contra las cuentas reales.
    const identificador = String(datos.get("usuario") ?? "");
    if (hayBaseDeDatos && identificador.includes("@")) {
      const sesion = await iniciarSesionConEmail(identificador, String(datos.get("clave") ?? ""));
      if (sesion) {
        if (await esAdministrador()) {
          if (await abrirAdminConSesion((await tokenDeSesion()) ?? "")) {
            // Carga completa a propósito: así no queda en memoria nada de la sesión anterior.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = "/admin";
            return;
          }
          // Sin el secreto de sesión no se puede abrir /admin: se sigue al panel de su propia cuenta.
        }
        let cuenta: string | null = null;
        try {
          const nueva = await completarAltaPendiente();
          // Cuenta recién armada tras confirmar el correo: falta el último paso del alta, el débito automático.
          if (nueva) {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = "/alta?paso=debito";
            return;
          }
          cuenta = await cuentaDeLaSesion();
        } catch {
          cuenta = await cuentaDeLaSesion();
        }
        if (cuenta) {
          // Carga completa a propósito: así no queda en memoria nada de la sesión anterior.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `/${cuenta}/calendario`;
          return;
        }
        setAviso("Ingresaste, pero tu email todavía no tiene un espacio armado. Empezá desde la suscripción.");
        setBuscando(false);
        return;
      }
      setAviso("El email o la contraseña no coinciden. Probá de nuevo.");
      setBuscando(false);
      return;
    }

    setAviso("");
    setBuscando(false);
    startTransition(() => accion(datos));
  }

  return (
    <form ref={formulario} onSubmit={enviar} className="mt-8 flex flex-col gap-5">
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
      {hayBaseDeDatos && recuperar && (
        <Link href="/ingresar/recuperar" className="toque -mt-2 w-fit text-sm font-normal text-suave underline underline-offset-4 transition hover:text-tinta">
          ¿Olvidaste tu contraseña?
        </Link>
      )}

      {aviso && (
        <p role="alert" className="rounded-xl bg-coral/15 px-4 py-3 text-sm text-tinta">
          {aviso}
        </p>
      )}
      {!aviso && estado?.error && (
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
