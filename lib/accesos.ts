// Contraseñas de las cuentas creadas desde /alta, para poder volver a ingresar.
// HOY ES UNA DEMO: se guardan en este navegador, con un hash simple, y solo sirven en él.
// Con servidor, el ingreso pasa a ser con mail y contraseña verificados del lado del servidor.
const CLAVE = "posty:v1:accesos";

interface Acceso {
  slug: string;
  email: string;
  sal: string;
  hash: string;
}

async function resumir(sal: string, clave: string) {
  const bytes = new TextEncoder().encode(`${sal}:${clave}`);
  const resumen = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function leer(): Acceso[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as Acceso[];
  } catch {
    return [];
  }
}

function escribir(lista: Acceso[]) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista));
  } catch {
    // Sin almacenamiento no se puede recordar la contraseña.
  }
}

export async function crearAcceso(slug: string, email: string, clave: string) {
  const sal = crypto.randomUUID();
  const acceso = { slug, email: email.trim().toLowerCase(), sal, hash: await resumir(sal, clave) };
  escribir([...leer().filter((a) => a.slug !== slug), acceso]);
}

// Devuelve la cuenta si el email (o la dirección de la cuenta) y la contraseña coinciden.
export async function verificarAcceso(identificador: string, clave: string): Promise<string | null> {
  const buscado = identificador.trim().toLowerCase();
  for (const a of leer()) {
    if (a.email !== buscado && a.slug !== buscado) continue;
    if ((await resumir(a.sal, clave)) === a.hash) return a.slug;
  }
  return null;
}

// Quita el acceso de una cuenta eliminada (ver "Eliminar mi cuenta" en el Perfil).
export function eliminarAcceso(slug: string) {
  escribir(leer().filter((a) => a.slug !== slug));
}
