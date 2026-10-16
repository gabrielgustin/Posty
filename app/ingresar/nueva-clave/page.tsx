import type { Metadata } from "next";
import { SITIO } from "@/lib/sitio";
import { Marco } from "../marco";
import { FormularioNuevaClave } from "./formulario";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Nueva contraseña · Posty",
  robots: { index: false },
};

export default function NuevaClave() {
  return (
    <Marco titulo="Elegí tu nueva contraseña" texto="Usá al menos 8 caracteres. Después entrás directo a tu panel.">
      <FormularioNuevaClave />
    </Marco>
  );
}
