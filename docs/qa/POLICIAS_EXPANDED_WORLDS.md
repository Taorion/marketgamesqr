# Guardias y Rufianes: mundos recorribles y pisos altos

Los 20 escenarios ahora tienen planos propios de 56–64 por 44–52 unidades, frente a las 26 × 22 anteriores. La superficie total es entre 4,6 y 5,8 veces mayor. Cada plano combina distritos de obstáculos, tres terrazas de distintas dimensiones y seis rampas. El burgo conserva su casco antiguo como uno de sus barrios; los nuevos distritos amplían la persecución.

Las terrazas tienen entre dos y cuatro unidades de altura. Se accede caminando por cualquiera de sus dos rampas. Los bordes bloquean el movimiento y las capturas entre desniveles; no hay saltos ni rutas debajo de las plataformas. Las posiciones, alturas y contactos siguen siendo responsabilidad del servidor. La captura lleva al preso al nivel de calle y el rescate mantiene las reglas existentes.

La cámara sigue al personaje en ordenador y móvil. El minimapa muestra participantes, terrazas, accesos, prisión y encuadre aproximado. «Ver mapa completo» permite observar toda la persecución, también desde prisión. Cada ronda nueva restaura la cámara de seguimiento. El cliente interpola la altura entre estados recibidos y encuadra inmediatamente los traslados a prisión.

El dibujo conserva la escala de los personajes mientras desplaza el encuadre. Solo se compone la porción visible durante la persecución, con fachadas y muros en profundidad, transparencia de obstáculos, barandas, pavimentos y rampas escalonadas. Se regeneraron las 20 miniaturas desde el mismo motor.

## Salas existentes y resultados

La versión de física pasa a 2. Las salas anteriores se cierran antes de simular posiciones sobre los nuevos mapas. Al volver a entrar, se libera la pertenencia anterior y se puede crear o unirse a una sala nueva. Las rondas ya archivadas y sus beneficios se conservan; las reclamaciones pendientes verifican la versión original junto con la configuración comercial vigente. No se requieren migraciones ni dependencias nuevas en producción.

## Verificación ejecutada

154 pruebas aprobadas, ninguna omitida, en bases de datos locales aisladas:

- Recorrido de todos los puntos libres muestreados cada media unidad en los 20 planos, usando transiciones físicas válidas. Acceso a pisos y prisiones.
- Subida y bajada de las 120 rampas con ambos equipos; bordes, esquinas y pasos largos sin atravesar desniveles.
- Captura en altura, traslado al suelo, rescate, recaptura, victoria y reinicio.
- Sesiones autenticadas independientes con altura sincronizada, reconexión e intento de enviar una altura inventada.
- Salas de dos a ocho jugadores, rechazo del noveno, equipos, colores, aislamiento y resultados canónicos.
- Reapertura de salas antiguas en espera, activas y terminadas; conservación e idempotencia de beneficios anteriores.
- Cámaras propias diferentes en escritorio, mapa general, prisión, controles DOM de teclado/joystick y movimiento reducido.
- Regresión de entrada desde Customer, catálogo de activaciones y Cumbre Qori.

Los renders en [policias-expanded](policias-expanded/) proceden del motor real con estados de prueba deterministas. **No son capturas de navegador.** [render-check.json](policias-expanded/render-check.json) mide Canvas nativo con ocho personajes; no acredita FPS en móviles o navegadores.

Pendiente: recorrido visual manual en navegador y dispositivos físicos, dos personas jugando simultáneamente y balance con grupos humanos de dos a ocho participantes. El control del navegador de esta sesión se había detenido por no poder verificar su URL; no se sustituyó esa comprobación por otra vía de automatización.

## Cómo probar

1. Recargar el enlace de la activación y crear una sala nueva; elegir escenario y cantidad de jugadores.
2. Abrir la invitación desde otra sesión, elegir los equipos y comenzar.
3. Moverse con WASD, flechas o joystick. La cámara acompaña al avatar. Consultar el minimapa y alternar «Ver mapa completo».
4. Recorrer una terraza subiendo por un acceso y bajando por el otro. Perseguir en ambos pisos; los bordes no permiten subir directamente ni capturar a través del desnivel.
5. Capturar, rescatar y terminar la ronda. Preparar una revancha y comprobar que se reinician posiciones, altura y cámara.

Desde el checkout aislado, con el PostgreSQL de QA preparado:

```powershell
& '../../.local-tools/node-v22.23.5-win-x64/node.exe' --test test/chaseElevation.test.js test/chaseWorlds.test.js test/chaseRules.test.js test/chaseRooms.integration.test.js
& '../../.local-tools/node-v22.23.5-win-x64/node.exe' scripts/chase-expanded-proof.cjs
```

El segundo comando usa la dependencia opcional de QA `@napi-rs/canvas` instalada en `tmp/chase-art-tools`; no forma parte del juego publicado.
