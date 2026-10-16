import { redirect } from "next/navigation";

// La raíz de una cuenta no tiene pantalla propia: se entra por el calendario.
export default async function PaginaCuenta({ params }: { params: Promise<{ estudio: string }> }) {
  const { estudio } = await params;
  redirect(`/${estudio}/calendario`);
}
