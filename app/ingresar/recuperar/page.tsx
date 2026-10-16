import type { Metadata } from "next";
import { SITIO } from "@/lib/sitio";
import { Marco } from "../marco";
import { FormularioRecuperar } from "./formulario";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Recuperar contraseña · Posty",
  robots: { index: false },
};

export default function Recuperar() {
  return (
    <Marco titulo="Recuperá tu contraseña" texto="Escribí el email con el que ingresás y te mandamos un enlace para elegir una nueva.">
      <FormularioRecuperar />
    </Marco>
  );
}
