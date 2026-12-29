import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";

export const metadata = { title: "Términos de uso" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Términos de uso" />
      <DocumentoLegal actualizado="28 de diciembre de 2026">
        <p>
          Estos términos regulan el uso de LEX Chile (el «Servicio»), ofrecido por [RAZÓN SOCIAL], RUT [RUT], con domicilio en [DOMICILIO]
          (el «Proveedor»). Al crear una cuenta aceptas estos términos.
        </p>

        <h2>1. Qué es el Servicio</h2>
        <p>
          Una herramienta de apoyo para profesionales del Derecho en Chile: gestión de causas, plazos y audiencias, pautas de análisis
          preliminar con inteligencia artificial y plantillas de escritos.
        </p>

        <h2>2. No es asesoría legal</h2>
        <ul>
          <li>El Servicio no presta asesoría jurídica ni reemplaza el criterio profesional.</li>
          <li>
            Los análisis generados con IA son pautas preliminares que pueden contener errores u omisiones. El usuario debe verificar la
            vigencia, redacción y pertinencia de cada norma en las fuentes oficiales.
          </li>
          <li>El cálculo y cumplimiento de los plazos procesales es responsabilidad exclusiva del usuario.</li>
        </ul>

        <h2>3. Cuenta</h2>
        <ul>
          <li>Debes entregar un correo válido y mantener la confidencialidad de tu contraseña.</li>
          <li>Eres responsable de la actividad realizada con tu cuenta.</li>
          <li>Puedes eliminar tu cuenta en cualquier momento desde «Mi cuenta».</li>
        </ul>

        <h2>4. Información que ingresas</h2>
        <p>
          Respecto de los datos de tus clientes y de terceros que registres, actúas como responsable del tratamiento y el Proveedor
          como encargado, tratándolos solo para prestar el Servicio. Debes contar con una base legal para ingresarlos y limitarte a los
          datos necesarios. Detalles en la Política de privacidad.
        </p>

        <h2>5. Uso aceptable</h2>
        <p>
          No puedes usar el Servicio para fines ilícitos, intentar acceder a datos de otros usuarios, eludir los límites de uso ni
          sobrecargar la infraestructura.
        </p>

        <h2>6. Límites de uso de IA</h2>
        <p>El número de consultas y análisis con IA por mes es limitado y puede variar según el plan contratado.</p>

        <h2>7. Precio</h2>
        <p>[Completar al habilitar los planes de suscripción: precio, renovación, cancelación y derecho a retracto (Ley 19.496).]</p>

        <h2>8. Disponibilidad y responsabilidad</h2>
        <p>
          El Proveedor procura un servicio continuo, pero no garantiza que esté libre de interrupciones. [Definir límites de
          responsabilidad conforme a la ley chilena.]
        </p>

        <h2>9. Cambios</h2>
        <p>Los cambios relevantes a estos términos se informarán con al menos [30] días de anticipación.</p>

        <h2>10. Ley aplicable</h2>
        <p>Estos términos se rigen por las leyes de la República de Chile. [Definir tribunales competentes.]</p>
      </DocumentoLegal>
    </>
  );
}
