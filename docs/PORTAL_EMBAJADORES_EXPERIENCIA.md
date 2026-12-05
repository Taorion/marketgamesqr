# Portal de embajadores: experiencia y presentación

## Alcance

Rediseño de `/seller/`, que es el destino del acceso «Portal de embajadores» de la home. Presentación editorial, navegación pública adaptable, explorador de cuatro herramientas, preguntas frecuentes y mejoras de uso en los formularios. La zona privada mantiene el CRM, enlaces personales, demostraciones, Academy, documentación, comisiones y pagos, con navegación lateral en escritorio y accesos desplazables en móvil.

La vista previa pública es ilustrativa. Los materiales privados y las herramientas comerciales siguen sujetos a la aprobación del expediente. No cambia la política de comisiones ni los endpoints de autenticación o registro.

## Funcionamiento añadido

- Explorar CRM, enlaces/QR, Academy/demostraciones y resultados con pestañas y teclado.
- Simular suscripciones por plan y cantidad, con gráfico accesible de seis meses y rango sincronizado con el campo numérico.
- Calcular un escenario de tickets independiente, usando `tickets_rate` de `/api/seller/terms`, con centavos y validación de importes.
- Consultar el progreso local de la solicitud, comprobar coincidencia de contraseñas y mostrar u ocultar su texto.
- Bloquear el envío de una solicitud hasta cargar las condiciones vigentes; recuperar la carga con un botón de reintento.
- Ocultar los enlaces de presentación al entrar a la zona privada para evitar destinos que estén ocultos.

Los datos del formulario no se guardan en almacenamiento local ni se envían por las nuevas ayudas. El registro continúa enviándose únicamente al confirmar la solicitud. Las simulaciones no representan saldos ni garantizan ingresos.

## Recursos gráficos

Imagen editorial generada con la herramienta integrada `image_gen`. Representa una conversación comercial ficticia, no un testimonio real. Versiones WebP optimizadas con Sharp:

- `seller/assets/ambassador-conversation.webp` (1200 × 800).
- `seller/assets/ambassador-conversation-mobile.webp` (640 × 427).

Prompt utilizado:

> Use case: photorealistic-natural. Asset type: premium editorial photograph for the Qori business ambassador web portal. Landscape 3:2 1536x1024. A sophisticated, authentic commercial photography scene in a contemporary Colombian independent design retail store with a small coffee bar. Two Latin American professionals around 30-40 years old: a smartly dressed male independent business advisor in a relaxed navy overshirt, and a confident female business owner in an elegant warm beige outfit. They are naturally discussing the owner's business with a thin tablet between them on a walnut table, attentive engaged expression, no looking at camera, no handshake, no staged thumbs-up. Their faces occupy the upper middle of the image, with ample uncluttered space in the lower third for an HTML overlay. Premium architectural interior, curated shelves blurred in background, a leafy plant, tasteful warm wood and soft off-white walls, subtle blue accents. Sunlit editorial aesthetic, authentic skin texture and natural hands, refined palette of navy, warm cream and caramel, exceptional professional composition, shallow depth of field, medium wide shot. No text, no branding, no watermarks, no artificial UI or charts. This illustrates a commercial conversation, not a real customer testimonial.

## Validación

Suites focalizadas: `sellerPremiumUI`, `sellerOpportunityUI`, `qoriSellerUI`, `sellerActivationUI`, `sellerPasswordRecovery.ui`, `sellerCommissionUI`, `sellerAcademyUI` y `sellerAcademyObjections`. Pase de navegador en 1440, 768, 390 y 320 px para presentación, recursos, pestañas, formularios y simuladores. Ingreso, registro, navegación privada y estados aprobado/pendiente se prueban con API simulada, sin altas ni mensajes reales. Las capturas y ejecutores locales se encuentran en `tmp/seller-premium-qa/` y `tmp/check-seller-premium.cjs` del checkout de publicación.

La publicación se verifica con el SHA exacto de `/api/version`, `/api/health`, la ruta `/seller/`, la tabla pública y hashes de los recursos que referencia el HTML servido. La comprobación pública en producción no envía solicitudes de registro ni credenciales.
