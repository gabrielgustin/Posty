import { notFound } from "next/navigation";
import { MuestraFondos } from "@/components/fondos/muestra";

// Página interna para revisar la biblioteca de fondos con varias paletas. Solo existe en desarrollo.
export default function PaginaFondos() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MuestraFondos />;
}
