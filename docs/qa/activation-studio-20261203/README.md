# Estudio visual de activaciones — 3 de diciembre de 2026

Entrada pública: `/empresa/?studio=demo`. Accesible desde la portada de Qori.
Entrada de negocio: Activaciones → Nueva activación.

El estudio conserva el formulario, validaciones, catálogo y API canónicos. Añade biblioteca con las 20 dinámicas, miniaturas de sus experiencias, arrastrar/seleccionar, lienzo navegable y configuración lateral. En móvil los tres paneles se alternan con botones. Las pantallas Bienvenida, Datos, Juego y Entrega usan el motor de la landing y una entrega de muestra no redimible.

La apariencia se guarda en `visual_config.appearance`. Los diseños nuevos conservan el formulario en `visual_config.builder_draft` para reabrirlos en el estudio; el servidor elimina este snapshot de la respuesta pública. La edición conserva el identificador y el estado anterior. Las activaciones históricas sin snapshot conservan su editor anterior.

La demo no necesita cuenta, bloquea las llamadas API, no crea participantes, salas ni premios y permite guardar en el navegador. `studio_import=1` lleva el diseño al portal tras iniciar sesión. Publicar conserva autorización, cuotas y reglas de premios existentes. Policías y Ladrones permite explorar sus escenarios; Cumbre ofrece prueba individual. Las salas multijugador requieren una activación publicada.

## Verificación

- 22 pruebas focalizadas: nuevo contrato de privacidad y preview, catálogo, ciclo de borradores, editor, invitaciones y capa de estilos.
- `scripts/verify-activation-studio.cjs`: navegador Chromium local, catálogo completo, arrastrar, apariencia, captura, borrador y formulario dinámico, navegación y controles a 1440, 390 y 320 píxeles.
- El contrato de publicación usa respuestas API simuladas y valida el payload contra el esquema real. No se publica una campaña ni se emiten premios reales durante QA.
- `browser-checks.json` y capturas documentan el resultado del recorrido.
- Una prueba histórica adicional de `interactiveActivationOptionalBeneficiaryData.test.js` busca textos de Validator y versiones antiguas que ya no aparecen en `origin/main` (`f9a87c2e`). Se mantuvo sin cambios; los otros cuatro casos de ese archivo pasaron.

Reproducción: Node 22 y Playwright Core; `PLAYWRIGHT_CORE_PATH` permite indicar la instalación de Playwright y `CHROME_PATH` el ejecutable. Ejecutar `node scripts/verify-activation-studio.cjs`; `--thumbnails` regenera las miniaturas desde las experiencias.

La prueba de publicación en producción requiere comprobar el SHA exacto en `/api/version`, `/api/health`, las rutas y assets nuevos y la demo pública. Los resultados locales no afirman una transacción real.

## Corrección de legibilidad del inspector

Los encabezados heredaban columnas del formulario ancho y algunos bloques restaban 72 píxeles al espacio disponible. El inspector ahora utiliza todo su ancho, encabezados apilados, campos de una columna y tipografía de 12–16 píxeles. Trivia, conectores, orden de pasos y preguntas de captura conservan sus controles dentro del panel. Las clases de ocultación vuelven a prevalecer sobre las reglas de presentación: por ejemplo, el contador de preguntas de Trivia no aparece en Golpea el topo.

`node scripts/audit-activation-studio-layout.cjs` comprueba las 20 dinámicas y las cinco pestañas compartidas en anchos 1440, 1024, 390 y 320 (96 combinaciones). `--portal` añade el contexto CSS `strategic-qr` del portal. Verifica ancho completo de encabezados, ausencia de desbordamientos internos y respeto de campos ocultos; no equivale a una sesión autenticada de producción. El recorrido funcional original también pasa después del ajuste, incluida creación/edición con API simulada, borradores y navegación móvil.
