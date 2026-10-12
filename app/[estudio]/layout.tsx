import { Suspense } from "react";
import { Shell } from "@/components/shell";
import estudios from "@/data/estudios.json";

export function generateStaticParams() {
  return estudios.map((e) => ({ estudio: e.slug }));
}

export default function LayoutEstudio({ children }: LayoutProps<"/[estudio]">) {
  return (
    <Suspense>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
