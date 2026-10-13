import { ProveedorDatos } from "@/components/proveedor-datos";

// Todo lo que vive en el panel de las cuentas comparte los datos cargados.
// La landing y la página de alta quedan fuera de este layout.
export default function LayoutPanel({ children }: { children: React.ReactNode }) {
  return <ProveedorDatos>{children}</ProveedorDatos>;
}
