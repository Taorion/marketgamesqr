# Editor de correos de Comunicaciones

En Empresa → Comunicaciones → Nueva comunicación, el canal Email y Email y redes incluye cuatro vistas:

- **Escribir y dar formato:** títulos, tamaño, negrilla, cursiva, subrayado, tachado, colores, alineación, listas, citas, imágenes por URL y deshacer/rehacer.
- **HTML + CSS:** edición del cuerpo del mensaje. Los estilos se convierten a atributos inline antes de enviar; tablas, tipografía, colores y espaciados se conservan dentro de las propiedades permitidas. No se ejecutan scripts ni se descargan hojas externas. Las reglas dinámicas, animaciones y fuentes externas no se incorporan. La representación puede variar entre lectores de correo.
- **Vista previa:** renderizado del servidor con un contacto de ejemplo y ancho de escritorio o móvil. Las imágenes adjuntas se agregan al enviar. No envía correos.
- **Plantillas:** guardar como nueva, aplicar, actualizar con revisión o eliminar una plantilla de la empresa. Incluye tres diseños iniciales editables. La plantilla guarda asunto, HTML/CSS, preheader y botón; no guarda audiencia ni adjuntos.

Para un enlace con texto propio, selecciona el texto y pulsa **Enlace con texto**, o usa ese botón para insertar texto nuevo. Escribe la etiqueta visible y la URL completa. Las URL escritas en texto normal también se convierten en enlaces al enviar, incluso en borradores anteriores.

El texto del botón principal se configura en el editor y usa el enlace de destino de la comunicación. El saludo admite `{{nombre}}`, `{{contacto}}` y `{{interes}}`. Los valores de cada contacto se escapan antes de entrar en el HTML.

Los accesos Mensaje, Audiencia, Configuración y Adjuntos desplazan el formulario al bloque correspondiente. Guardar borrador conserva el diseño para editarlo o duplicarlo después. El formato se envía con la conexión de correo de Qori; se bloquea el paso a borradores externos de texto simple para evitar perderlo silenciosamente.

## Implementación

- `metadata.email_content` contiene versión, modo, HTML, CSS, preheader y etiqueta de botón. `email_body` conserva una alternativa de texto generada por el servidor, con destinos de enlaces.
- `communicationEmailContent.js` valida tamaños, sanea HTML y URL, aplica CSS con Juice sin carga de recursos externos y vuelve a sanear el resultado. Las exportaciones del editor nunca se insertan sin sanear en la vista previa ni en el envío.
- Quill 2.0.3 se sirve localmente en `empresa/vendor/quill/`, con su licencia. La exportación HTML se trata como entrada no confiable, incluido el caso cubierto por GHSA-v3m3-f69x-jf25. El renderizador requiere Node 22.12 o superior; la release fija la rama 22.
- La vista previa usa un iframe aislado y una CSP sin scripts, formularios ni hojas externas.
- `business_email_templates` tiene índice por empresa/fecha, RLS activado y sin permisos para PUBLIC, anon o authenticated. El backend aplica el ámbito de empresa y las reglas existentes de roles y plan. Las actualizaciones de plantilla verifican su revisión para no sobrescribir cambios concurrentes.
- Se conservan cuotas, consentimiento, bajas, adjuntos y protección de reintentos de comunicaciones. La nueva migración existe en `database/migrations/` y `supabase/migrations/`.

## Verificación

`test/communicationEmailContent.test.js` cubre enlaces, CSS inline, HTML completo, personalización, contenido hostil, límites y el markup final con baja y botón.

`test/communicationEmailPersistence.integration.test.js` se ejecuta con `MAIL_EDITOR_TEST_DATABASE_URL` apuntando exclusivamente a PostgreSQL local. Comprueba plantillas entre empresas, revisión concurrente, creación/edición de comunicaciones y el payload completo de Resend con proveedor simulado; también verifica reintentos sin doble envío.

Se recorrió el formulario real y sus scripts en un fixture de navegador con PostgreSQL local a 1440, 390 y 320 px: formato, enlace personalizado, vista previa del servidor, HTML/CSS, guardar plantilla, recargar, aplicar, guardar borrador y reabrir. Sin envíos reales ni prueba de recepción en un buzón externo.
