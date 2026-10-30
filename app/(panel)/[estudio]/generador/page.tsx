import { redirect } from "next/navigation";

// El Corrector AI vive dentro de Aprobación: esta URL solo redirige (con la pieza, si viene).
export default async function PaginaGenerador({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>;
  searchParams: Promise<{ pieza?: string }>;
}) {
  const { estudio } = await params;
  const { pieza } = await searchParams;
  redirect(pieza ? `/${estudio}/aprobacion?pieza=${encodeURIComponent(pieza)}&corregir=1` : `/${estudio}/aprobacion`);
}
