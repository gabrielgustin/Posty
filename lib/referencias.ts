// Cuentas de Instagram que una marca toma como referencia.

export const MAX_REFERENCIAS = 10;
export const MAX_NOTA = 300;
export const MAX_EJEMPLO = 1500;

// Acepta "@usuario", "usuario" o el link del perfil y devuelve el usuario en
// minúsculas, o null si no parece un perfil (por ejemplo, el link de una publicación).
export function usuarioDeInstagram(entrada: string): string | null {
  let t = entrada.trim().toLowerCase();
  const enlace = /instagram\.com\/([^/?#\s]+)/.exec(t);
  if (enlace) {
    if (["p", "reel", "reels", "stories", "explore", "tv", "accounts"].includes(enlace[1])) return null;
    t = enlace[1];
  }
  t = t.replace(/^@+/, "").replace(/[/?#].*$/, "");
  return /^[a-z0-9._]{1,30}$/.test(t) ? t : null;
}
