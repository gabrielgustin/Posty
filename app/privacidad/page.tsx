import type { Metadata } from "next";
import "@/components/landing/landing.css";
import { NOMBRE } from "@/components/landing/contenido";
import { Apartado, PaginaLegal } from "@/components/landing/legal";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Política de privacidad · Posty",
  alternates: { canonical: "/privacidad" },
};

export default function Privacidad() {
  return (
    <PaginaLegal titulo="Política de privacidad" actualizado="octubre de 2026">
      <Apartado titulo="1. Quién es responsable de tus datos">
        <p>
          El responsable es el titular de {NOMBRE}, que presta el servicio desde la República Argentina. Si tenés preguntas
          sobre tus datos, escribinos por WhatsApp o desde la app.
        </p>
      </Apartado>

      <Apartado titulo="2. Qué datos guardamos">
        <ul>
          <li>
            <strong>De tu cuenta:</strong> email y contraseña (guardada de forma protegida).
          </li>
          <li>
            <strong>De tu marca:</strong> nombre, rubro, logo, colores, tono de voz, público, temas y datos de contacto que
            vos cargues.
          </li>
          <li>
            <strong>De tu contenido:</strong> las piezas del calendario, sus versiones, comentarios y el historial de
            aprobaciones.
          </li>
          <li>
            <strong>De uso:</strong> cuánto consume tu cuenta del servicio, para mantener los topes de tu plan y la calidad.
          </li>
          <li>
            <strong>De pago:</strong> el estado de tu suscripción. Los datos de tu tarjeta los procesa Mercado Pago y no
            pasan por {NOMBRE}.
          </li>
        </ul>
        <p>
          <strong>No guardamos datos personales de tus clientes finales</strong> ni de quienes te siguen en redes.
        </p>
      </Apartado>

      <Apartado titulo="3. Para qué los usamos">
        <ul>
          <li>Prestarte el servicio: armar, mostrar y entregar tu contenido.</li>
          <li>Cobrar tu suscripción y avisarte lo importante de tu cuenta.</li>
          <li>Mejorar y mantener la plataforma y cuidar su seguridad.</li>
          <li>
            Evitar que se repita contenido: las piezas de más de 3 meses salen de tu calendario, pero guardamos un registro
            mínimo (tema, título, formato y fecha) para no volver a proponerte lo mismo.
          </li>
        </ul>
        <p>No vendemos tus datos ni los usamos para publicidad de terceros.</p>
      </Apartado>

      <Apartado titulo="4. Con quién los compartimos">
        <p>Para dar el servicio usamos proveedores que tratan datos en nuestro nombre:</p>
        <ul>
          <li>Alojamiento y base de datos: Vercel y Supabase.</li>
          <li>
            Inteligencia artificial: el perfil de tu marca y el pedido de contenido se envían al proveedor de IA (Anthropic)
            para generar los textos, a través de OpenRouter. Si le pedís a Posty que lea el sitio web de tu marca, el texto
            público de ese sitio se envía al mismo proveedor para extraer los datos de tu perfil.
          </li>
          <li>
            Fondos e imágenes con IA: la descripción del fondo (sin datos personales) se envía a fal.ai para crear la
            imagen.
          </li>
          <li>Pagos: Mercado Pago.</li>
        </ul>
        <p>Algunos de estos proveedores pueden estar en otros países.</p>
      </Apartado>

      <Apartado titulo="5. Cuánto tiempo los conservamos">
        <p>
          Mientras tengas la cuenta activa. Si pedís la baja, conservamos tus datos por un tiempo razonable por si querés
          volver. Podés pedir que los borremos antes, o usar «Eliminar mi cuenta» en tu perfil.
        </p>
      </Apartado>

      <Apartado titulo="6. Tus derechos">
        <p>
          Podés acceder a tus datos, corregirlos, pedir que los eliminemos y llevarte una copia: desde Ajustes o
          escribiéndonos. La Agencia de Acceso a la Información Pública es el órgano de control de la Ley 25.326 y atiende
          denuncias y reclamos por incumplimientos.
        </p>
      </Apartado>

      <Apartado titulo="7. Cookies y almacenamiento en tu navegador">
        <p>
          Usamos el almacenamiento del navegador y una cookie de sesión para mantenerte dentro de tu cuenta y recordar
          preferencias como el modo oscuro. No usamos cookies de publicidad.
        </p>
      </Apartado>

      <Apartado titulo="8. Cambios en esta política">
        <p>Si la modificamos, publicamos la nueva versión acá con su fecha.</p>
      </Apartado>
    </PaginaLegal>
  );
}
