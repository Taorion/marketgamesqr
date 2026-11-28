# Menú inmersivo · Policías y Ladrones

Revisión posterior al arte v10. El usuario eligió explícitamente «Menú inmersivo de videojuego».

## Experiencia

- Jugar y Explorar mundos son pantallas separadas. La página no obliga a recorrer un catálogo debajo de todos los controles.
- Crear sala y Tengo un código presentan solo los campos pertinentes. Un enlace con código abre la opción de unirse; salir de una sala devuelve la opción de crear otra.
- El atlas mantiene los veinte mapas y añade búsqueda sin distinción de acentos, categorías y retorno a la preparación. Seleccionar mapa sigue pasando por el servidor cuando ya existe una sala; los invitados no obtienen permisos adicionales.
- Durante la ronda el escenario ocupa el área principal. El panel de compañía se abre voluntariamente, detiene la intención local de movimiento y se cierra con su botón o Escape. El reloj del servidor continúa.
- El resultado concentra los equipos y la revancha. Se ampliaron tipografías, controles y tarjetas; la composición de móvil y horizontal tiene reglas específicas.
- El título de la pestaña usa Qori Games exclusivamente para QORI_CHASE. El resto del catálogo conserva su presentación.

La composición está en `activacion/policias-experience.css`, las pantallas en `policias-shell.js` y su estado de presentación en `policias.js`. No hay modificaciones de reglas, geometría, permisos, premios ni migraciones.

## Validación ejecutada

51 pruebas aprobadas, cero fallos y cero omitidas:

```powershell
node --test test/chaseUI.test.js test/chaseSession.test.js test/chaseRooms.integration.test.js test/chaseCustomerEntry.integration.test.js test/chaseAward.integration.test.js test/interactiveActivationRetainedCatalog.test.js
```

Los nuevos casos comprueban navegación sin crear salas accidentalmente, conservación del nombre y escenario, invitación con código, filtros y búsqueda, ausencia de resultados con retorno accesible, inicio autoritativo desde el atlas y cierre del panel de compañía con restauración del foco.

JavaScript pasa la comprobación de sintaxis; la hoja de estilos se analizó con el parser de JSDOM. `git diff --check` no detectó errores. El analizador PostCSS no está instalado y no se añadió como dependencia.

## Pendiente

La revisión visual real de esta composición en escritorio y móvil no está ejecutada: en los intentos anteriores la herramienta de navegador bloqueó la interacción al no poder verificar la URL. Las pruebas de DOM y el análisis de CSS no sustituyen esa revisión. Tampoco acreditan por sí solos que el producto completo esté listo para un lanzamiento público independiente.
