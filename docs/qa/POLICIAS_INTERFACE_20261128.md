# Policías y Ladrones: interfaz de juego

La página adopta una presentación propia de Guardas y Rufianes: menú, escenario protagonista, preparación de sala, tarjetas de bando, compañía, atlas visual de veinte mundos, instrucciones en diálogo y pantalla de victoria con revancha.

La integración conserva los contratos de sala y resultados de Qori. Los recursos del atlas se generan desde el renderer del juego con `scripts/chase-world-thumbnails.cjs`; son veinte WebP, aproximadamente 727 KB en total, cargados de forma diferida.

## Verificación ejecutada

- 141 pruebas aprobadas, cero fallos y cero omitidas: equipos, mundos, arte, interfaz, recuperación de sesión, reglas, salas con PostgreSQL, resultados y entrada Customer, catálogo y regresiones de Cumbre.
- Nuevos casos: selección del atlas y bloqueo para invitados, controles pendientes y errores sin duplicar salas, instrucciones que detienen el movimiento y devuelven el foco al escenario.
- Verificados los avisos de preparación de sala, la identidad durante captura y rescate, la victoria de compañeros presos y la liberación de teclas de movimiento sobre controles de interfaz.
- Sintaxis JavaScript y `git diff --check` correctos.
- Vista de entrada del primer rediseño revisada en Chrome local; captura real visible en la conversación. Se comprobaron encabezado, escenario, formulario y disposición de escritorio. El refinamiento posterior de retratos y marcadores tiene pruebas automatizadas, pero no una nueva captura validada.

## Límites de la comprobación

La herramienta de control del navegador detuvo la sesión al no poder determinar con seguridad la URL activa. La revisión visual móvil y la interacción visual del lobby de esta nueva interfaz quedan pendientes. Las pruebas automatizadas no sustituyen esas comprobaciones. No se emitieron premios de producción para esta revisión.

## Probar

Entrar al enlace existente de una activación Policías y Ladrones. Elegir nombre, número de jugadores y escenario; crear la sala y compartir su código. Desde otra sesión, unirse y elegir el bando disponible. Iniciar como anfitrión, abrir y cerrar las instrucciones durante la partida y comprobar el retorno de controles. Al terminar, preparar revancha o cambiar de sala.

Para regenerar las miniaturas: instalar la dependencia de QA opcional `@napi-rs/canvas@1.2.1` en `tmp/chase-art-tools` y ejecutar `node scripts/chase-world-thumbnails.cjs`. No es dependencia del servidor de producción.
