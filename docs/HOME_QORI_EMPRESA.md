# Entrada de Qori Empresa

La home presenta primero la gestión del negocio, las campañas, marketing automation y gamificación. La introducción anterior de filosofía sigue disponible más abajo. El programa gratuito conserva su bloque y el Portal de embajadores conserva `/seller/`, con un acceso adicional en la primera sección.

## Experiencia

- Portada con fotografía editorial, título explícito y accesos a programas gratuitos y herramientas.
- Cinco pestañas: organización, campañas, automatización, gamificación y resultados.
- Seis grupos desplegables con las herramientas del negocio.
- Cuatro recorridos de aplicación: restaurantes, comercio, servicios y varias sedes.
- Interacciones locales sin escrituras, cuentas, seguimiento ni envíos. Los ejemplos están identificados como ilustrativos; no contienen métricas o testimonios inventados.
- Pestañas con flechas, Home y End; enlace para saltar al contenido; preferencia de movimiento reducido; menú y acceso a la cuenta en móvil.
- El aviso de cookies mantiene su texto y decisiones, con una composición más compacta únicamente en esta home.

La automatización descrita se limita a captura digital y centralización de información y comunicaciones. Los envíos necesitan canales y permisos configurados; no se presenta un motor autónomo de campañas ni resultados garantizados. Se informan los límites del plan y los tickets de los beneficios.

## Archivos

- `qori-web/index.html`
- `qori-web/css/empresa-home.css`
- `qori-web/js/empresa-home.js`
- `qori-web/img/empresa-home/business-owner.webp` (1200 × 800)
- `qori-web/img/empresa-home/business-owner-mobile.webp` (700 × 467)

## Imagen y procedencia

Fotografía editorial generada con la herramienta integrada **image_gen** el 5 de diciembre de 2026; no representa una clienta ni un testimonio real. Se optimizó a WebP con Sharp. Los iconos y diagramas son SVG/HTML del propio proyecto.

Prompt utilizado:

> Use case: photorealistic-natural. Asset type: premium enterprise software website editorial photograph, landscape 3:2, 1536x1024. Create a polished, cinematic, extremely professional commercial photograph for Qori Empresa, a Colombian business management and marketing platform. A confident Latin American female business owner around 35, dark wavy hair, tailored deep navy modern business-casual outfit, naturally reviewing a slim laptop at the counter of her sophisticated contemporary concept store / coffee retail showroom. A colleague and an elegantly organized shop subtly blurred in the far background. Authentic entrepreneurial environment, warm wood, glass, plants, organized premium shelves, elegant architecture, no corporate handshake clichés. Main subject occupies right half, left half has tasteful dark navy architectural negative space for website overlay; relaxed natural working posture, believable hands, no eye contact with camera. Rich midnight blue shadows with subtle electric blue window reflection and warm golden natural afternoon light on face, high-end editorial photography, shallow depth of field, precise realistic textures, premium art direction, full bleed, no border. No written words, logos, watermarks, charts or baked-in UI. This is a branded editorial illustration, not a testimonial.

## Comprobación

`node --test test/enterpriseHomeUI.test.js` verifica accesos, pestañas, navegación por teclado y ejemplos. El pase de navegador comprueba 1440, 768, 390 y 320 px, imágenes, áreas interactivas, menú, seis grupos desplegables, cuatro recorridos, anclas, errores JS, recursos y desbordamiento. Las capturas de QA quedan en `tmp/home-enterprise-qa/` del checkout de publicación. La publicación se valida con SHA exacto en `/api/version`, `/api/health` y recursos servidos en `gosqori.com`.
