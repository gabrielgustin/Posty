import { Suspense } from "react";
import { Revendedores, type CuentaRevendedor } from "@/components/admin/revendedores";
import { haySesionAdmin } from "@/lib/admin/sesion";
import { hayClaveSecreta, supabaseServidor } from "@/lib/supabase/servidor";

// Lista de cuentas de marca blanca, leída en el servidor con la clave secreta (incluye el email del dueño).
async function cargar(): Promise<{ cuentas: CuentaRevendedor[]; error?: string }> {
  if (!(await haySesionAdmin())) return { cuentas: [], error: "Tu sesión de administración venció." };
  if (!hayClaveSecreta) return { cuentas: [], error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };
  const admin = supabaseServidor();
  const filas = await admin
    .from("cuentas")
    .select("id, plan, estado, nombre:perfil->>nombre, revendedor:perfil->>revendedor, miembros(usuario_id, rol)")
    .not("perfil->>revendedor", "is", null)
    .order("creada", { ascending: false });
  if (filas.error) return { cuentas: [], error: "No pudimos leer las cuentas." };

  // shortcut: un pedido por dueño para leer su email; alcanza para decenas de cuentas, pasar a una vista si son cientos.
  const cuentas = await Promise.all(
    filas.data.map(async (f) => {
      const dueno = (f.miembros as { usuario_id: string; rol: string }[]).find((m) => m.rol === "dueno");
      const usuario = dueno ? await admin.auth.admin.getUserById(dueno.usuario_id) : null;
      return {
        id: f.id as string,
        nombre: (f.nombre as string) || f.id,
        plan: f.plan as string,
        estado: f.estado as string,
        revendedor: f.revendedor as string,
        email: usuario?.data.user?.email ?? "",
      };
    }),
  );
  return { cuentas };
}

async function Contenido() {
  const { cuentas, error } = await cargar();
  return <Revendedores cuentas={cuentas} error={error} />;
}

// Los datos se piden al abrir la página: van dentro de Suspense (lo exige Next para no bloquear la ruta).
export default function PaginaRevendedores() {
  return (
    <Suspense fallback={<p className="text-sm text-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}
