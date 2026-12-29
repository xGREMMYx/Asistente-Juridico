import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";
import { proveedorElegido } from "@/lib/ia/proveedor";

export const metadata = { title: "Política de privacidad" };

export default function Pagina() {
  const gemini = proveedorElegido() === "gemini";
  return (
    <>
      <EncabezadoPagina titulo="Política de privacidad" />
      <DocumentoLegal actualizado="28 de diciembre de 2026">
        <p>
          Esta política explica cómo LEX Chile trata los datos personales, conforme a la Ley 19.628 sobre protección de la vida privada,
          modificada por la Ley 21.719.
        </p>

        <h2>1. Responsable</h2>
        <p>
          [RAZÓN SOCIAL], RUT [RUT], domicilio [DOMICILIO]. Contacto para privacidad: [CORREO DE PRIVACIDAD]. [Indicar delegado de
          protección de datos, si se designa.]
        </p>

        <h2>2. Qué datos tratamos y para qué</h2>
        <ul>
          <li>
            <strong>Datos de tu cuenta</strong> (correo y contraseña cifrada): para darte acceso. Base: ejecución del contrato.
          </li>
          <li>
            <strong>Contenido que registras</strong> (causas, plazos, audiencias, relatos, escritos y conversaciones del chat): para guardarlo y sincronizarlo
            entre tus dispositivos. Respecto de los datos de tus clientes, tú eres el responsable y nosotros actuamos como encargado.
          </li>
          <li>
            <strong>Uso del servicio</strong> (contador de consultas y análisis con IA): para aplicar los límites de tu plan.
          </li>
        </ul>
        <p>No vendemos datos ni los usamos con fines publicitarios.</p>

        <h2>3. Inteligencia artificial</h2>
        <p>
          Al usar el chat o solicitar un análisis con IA, tu consulta o relato, y los mensajes recientes de esa conversación, se envían a{" "}
          {gemini ? "Google (API de Gemini)" : "Anthropic (API de Claude)"} para generar la respuesta.{" "}
          {gemini
            ? "Durante esta etapa de prueba usamos el nivel gratuito: Google puede usar lo que envías para mejorar sus productos, y revisores humanos pueden leerlo. No ingreses datos personales ni confidenciales: usa solo casos inventados."
            : "Según sus condiciones comerciales, Anthropic no usa esos datos para entrenar sus modelos. [Verificar el período de retención vigente en el contrato.] Te recomendamos no incluir nombres ni RUT en las consultas ni en los relatos."}
        </p>

        <h2>4. Encargados y transferencias internacionales</h2>
        <ul>
          <li>Supabase (base de datos y autenticación) — región [REGIÓN DEL PROYECTO].</li>
          <li>{gemini ? "Google" : "Anthropic"} (chat y análisis con IA) — Estados Unidos.</li>
          <li>[Hosting de la aplicación, p. ej. Vercel] — [REGIÓN].</li>
        </ul>
        <p>[Indicar las garantías que respaldan cada transferencia internacional.]</p>

        <h2>5. Conservación</h2>
        <p>
          Conservamos tus datos mientras tu cuenta esté activa. Al eliminarla se borran del servidor de inmediato; las copias de
          respaldo se eliminan en un plazo de [X] días.
        </p>

        <h2>6. Tus derechos</h2>
        <p>
          Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, portabilidad y bloqueo. Desde «Mi cuenta» puedes
          exportar tus datos y eliminar tu cuenta; para lo demás, escribe a [CORREO DE PRIVACIDAD]. Responderemos en el plazo legal. Si
          no quedas conforme, puedes reclamar ante la Agencia de Protección de Datos Personales.
        </p>

        <h2>7. Seguridad</h2>
        <p>
          Usamos conexiones cifradas (HTTPS), aislamiento de datos por usuario a nivel de base de datos y cifrado en reposo del
          proveedor. Además, antes de guardarlos, nuestro servidor cifra con AES-256 los datos que identifican a tus clientes y
          describen sus casos (carátula, rol, cliente, notas, plazos, audiencias, y el título y contenido de análisis y escritos), con
          una clave distinta para cada cuenta. Al eliminar tu cuenta se destruye esa clave. Al cerrar sesión, se borra la copia local de
          tus datos en ese dispositivo.
        </p>

        <h2>8. Cambios</h2>
        <p>Informaremos los cambios relevantes a esta política por correo o dentro del Servicio.</p>
      </DocumentoLegal>
    </>
  );
}
