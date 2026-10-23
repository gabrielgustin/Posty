import { Suspense } from "react";
import { Descuentos, type Descuento } from "@/components/admin/descuentos";
import { haySesionAdmin } from "@/lib/admin/sesion";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

async function cargar(): Promise<{ lista: Descuento[]; error?: string }> {
  if (!(await haySesionAdmin())) return { lista: [], error: "Tu sesión de administración venció." };
  if (!hayClaveSecreta) return { lista: [], error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };
  const r = await supabaseServidor().from("descuentos").select("id, codigo, porcentaje, meses, vence, usos, usos_max, activo, nota").order("creada", { ascending: false });
  if (r.error) return { lista: [], error: "No pudimos leer los códigos (¿está aplicada la migración de descuentos?)." };
  return { lista: r.data as Descuento[] };
}

async function Contenido() {
  const { lista, error } = await cargar();
  return <Descuentos lista={lista} error={error} />;
}

export default function PaginaDescuentos() {
  return (
    <Suspense fallback={<p className="text-sm text-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}
