# Invitación pública a embajadores — 5 de diciembre de 2026

La experiencia pública vive en `/embajadores/` y `/embajadores/veterinario/`. Explica qué recomienda el embajador, qué hace, cómo solicita acceso y cuándo se genera una comisión. El portal operativo y la solicitud siguen en `/seller/` y `/seller/#postular`.

## Experiencia

- Fotografías editoriales, jerarquía visual azul y blanca, imágenes adaptadas a móvil y navegación accesible.
- Tres vistas de producto: Empresa, Customer y Seller. Cuatro ejemplos comerciales por sector; mascotas es la selección inicial de la variante veterinaria.
- Cinco pasos navegables desde la solicitud hasta el seguimiento de comisiones y pagos; navegación con teclado y estados seleccionados accesibles.
- Escenario de uno a cien negocios y seis meses, calculado con `/api/seller/terms`. Un fallo o una tabla incompleta impide mostrar importes y ofrece reintentar. Las cantidades inválidas borran el escenario anterior.
- Requisitos, preguntas frecuentes, condiciones completas y enlace a la solicitud. Compartir conserva la variante y ofrece copia manual cuando el navegador no permite compartir ni copiar.

No cambia el esquema de comisión, la aprobación, el registro, la atribución ni el portal autenticado. Los escenarios son ilustrativos, no ingresos garantizados. No hay testimonios ficticios ni cifras comerciales inventadas. Las escenas se identifican como ilustrativas en su texto alternativo.

## Imágenes y procedencia

Generadas con la herramienta integrada `image_gen`, no con un proveedor externo. Originales 1536 × 1024; optimización WebP con Sharp a 1200 y 640 píxeles. Los recursos finales están en `qori-web/embajadores/assets/`:

- `opportunity.webp` y `opportunity-mobile.webp`: profesional independiente frente a un comercio.
- `business-customer.webp` y `business-customer-mobile.webp`: relación entre un negocio y su clienta.

Prompt de la imagen principal:

> Use case: photorealistic-natural. Premium website editorial hero for Qori's independent business ambassador invitation. Landscape 3:2, 1536x1024. An approachable, confident Latin American independent business professional, a woman around 34 with shoulder-length dark hair, beautifully tailored midnight-blue relaxed blazer over ivory shirt, standing outside an elegant independent concept store on a sunny contemporary Bogotá pedestrian street. She holds a slim closed laptop folio at her side and looks naturally toward the store with a slight confident smile, no direct camera pose, genuine human expression. Contemporary boutique with warm wooden frame and subtle plants in background, no signage lettering. Medium shot, subject in right third, left half tasteful darker navy tinted architectural negative space, strong cinematic composition for a premium software invitation campaign. Natural amber late-afternoon sun on face and hair, polished professional lifestyle photography, rich navy blue / white / warm stone palette, realistic skin, believable hands. Beautiful subtle depth of field. Aspirational grounded independent entrepreneurship, not wealth imagery. No text, logos, watermarks, UI or badges. Illustrative promotional scene, not a real testimonial.

Prompt de la imagen de negocio:

> Use case: photorealistic-natural. Asset type: professional editorial photograph for Qori's business ambassador invitation website, a business use-case section. Landscape 3:2, 1536x1024. At an elegant small Colombian specialty cafe, a warm Latin American cafe owner around 40 in a refined indigo apron hands a beautifully prepared takeaway coffee to a smiling customer while the customer checks a smartphone held naturally near the counter. Both are in three-quarter view, engaged with each other, candid interaction. Well organized wood counter, subtle navy-blue ceramics, warm cream architectural surfaces, tasteful plants, windows with soft daylight, premium commercially photographed atmosphere. Clearly show the human business/customer relationship, no fake app screens, no visible QR codes, no brands or text. Clean composition with people centered and room around them, realistic anatomy and natural hands, richly detailed but visually calm, upscale lifestyle editorial quality. This scene illustrates customer engagement, not a real Qori client or testimonial.

## Verificación

`test/ambassadorInvitationUI.test.js` cubre variantes, teclado, pasos, importes, cantidades inválidas, errores de API, recuperación, escape de contenido y compartir. Chrome comprueba las dos rutas, imágenes, tres productos, cuatro sectores, cinco pasos, cuatro planes, menús y enlaces, sin crear registros ni enviar mensajes. La vista general se comprueba a 320, 390, 768 y 1440 píxeles; la veterinaria a 390 y 1440.

La publicación se verifica con el SHA exacto en `/api/version`, salud del servicio y comparación de los HTML y recursos servidos con los archivos del commit. El recorrido privado y los pagos reales no forman parte de esta revisión de la invitación pública.
