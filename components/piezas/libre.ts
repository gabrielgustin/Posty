import { validarDiseno } from "@/lib/diseno/esquema";
import { zonaLibre, type ZonaBloque } from "@/lib/diseno/zonas";
import type { Contenido } from "@/lib/tipos";

// Lo que el editor manual le cambia a la portada además de lo que ya lee `estiloDe` (fondo.tsx):
// en qué zona va el bloque de texto (solo con la disposición "libre") y si se muestra el @usuario.
// Sin diseño o con uno inválido: zona null y @usuario visible, o sea, las plantillas de siempre.
export function ajusteLibre(contenido: Contenido): { zona: ZonaBloque | null; usuario: boolean } {
  if (!contenido.diseno) return { zona: null, usuario: true };
  const r = validarDiseno(contenido.diseno);
  if (!r.ok) return { zona: null, usuario: true };
  return { zona: zonaLibre(r.diseno), usuario: r.diseno.usuarioVisible !== false };
}

// Márgenes del bloque de texto de la portada para cada zona. `abajo` son los de siempre de cada plantilla;
// `margenArriba` es el espacio que deja el bloque cuando va arriba, debajo del logo.
export function margenesDeBloque(zona: ZonaBloque | null, abajo: React.CSSProperties, margenArriba: number): React.CSSProperties {
  if (zona === "centro") return { marginTop: "auto", marginBottom: "auto" };
  if (zona === "arriba") return { marginTop: margenArriba, marginBottom: "auto" };
  return abajo;
}
