# Biblioteca de documentos del chat

El chat solo cita documentos cargados aquí. Cada referencia (título, organismo, página, fecha y PDF) sale de la base de datos: la IA elige qué pasajes citar, pero no escribe esos datos.

## Preparación (una vez)

1. Ejecuta `supabase/migrations/0004_chat_biblioteca.sql` en el SQL Editor de Supabase. Crea las tablas, la búsqueda y el bucket privado `documentos`.
2. Comprueba que `.env.local` tenga `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY`. El script escribe en ese proyecto.

## Cargar documentos

1. Descarga los PDF desde el sitio oficial y déjalos en una carpeta **fuera del repositorio**. Las sentencias se descargan a mano desde el [buscador del Poder Judicial](https://juris.pjud.cl/).
2. En la misma carpeta crea `documentos.json`:

   ```json
   [
     {
       "archivo": "codigo-del-trabajo.pdf",
       "tipo": "normativa",
       "titulo": "Código del Trabajo",
       "organismo": "Biblioteca del Congreso Nacional",
       "identificador": "DFL 1 (Trabajo)",
       "fecha": "2026-07-22",
       "url": "https://www.bcn.cl/leychile/navegar?idNorma=207436"
     },
     {
       "archivo": "sentencia.pdf",
       "tipo": "jurisprudencia",
       "titulo": "Carátula de la causa",
       "organismo": "Corte Suprema",
       "identificador": "Rol 0000-2025",
       "fecha": "2025-05-10",
       "url": "https://juris.pjud.cl/busqueda"
     }
   ]
   ```

   Los valores son un ejemplo: usa los de cada documento. `fecha` es la de la sentencia o la de la versión de la norma.

3. Revisa sin escribir nada y luego carga:

   ```bash
   npm run documentos:cargar -- "C:/ruta/a/la/carpeta" --simular
   npm run documentos:cargar -- "C:/ruta/a/la/carpeta"
   ```

## Reglas

- Solo se aceptan enlaces de los sitios de `lib/documentos/catalogo.ts` (BCN, Diario Oficial, Poder Judicial, Tribunal Constitucional y Dirección del Trabajo). El script comprueba el dominio del enlace, **no** que el PDF provenga de ahí: eso lo garantiza quien lo carga.
- Los PDF escaneados se rechazan porque no tienen texto. Conviértelos antes con OCR.
- La página citada es la posición en el PDF, que puede diferir del número impreso.
- Repetir la carga es seguro: un PDF ya cargado solo actualiza sus datos.
- Para actualizar una norma, carga el PDF nuevo con el mismo `identificador` y una `fecha` posterior. La versión anterior deja de aparecer en las respuestas, pero se conserva para las conversaciones que ya la citaron.
- Tamaño máximo por PDF: 50 MB (el plan de Supabase puede fijar uno menor).
- Revisa que las sentencias no expongan datos personales que no corresponda difundir: todas las cuentas pueden leer la biblioteca.
