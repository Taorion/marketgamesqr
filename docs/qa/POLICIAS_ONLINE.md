# Guardias y Rufianes: salas públicas y espectadores

Entrada independiente: `/jugar/guardias-y-rufianes/`. También se accede desde «Salas públicas» en la activación. Basta un apodo para jugar; mirar una sala pública no requiere ocupar un puesto. Si no hay nadie esperando, «Encontrar partida» crea una sala pública para que otros la encuentren. El listado muestra personas y salas reales, sin jugadores ficticios.

## Comportamiento

- Directorio público paginado con filtro de escenario y estado, cupos disponibles y actualización cada cinco segundos.
- Salas públicas o privadas por código, de dos a ocho personas. Las privadas no aparecen en el directorio ni admiten espectadores.
- Las salas públicas esperan quince segundos cuando hay ambos equipos y luego inician la cuenta atrás. No hace falta llenar los ocho cupos ni coordinarse por fuera del juego. El anfitrión puede iniciar antes.
- Cada persona recibe un bando inicial y puede cambiar mientras quede lugar para el otro equipo. Se conservan color, nombre, reconexión y revancha.
- El espectador ve el mapa completo o sigue a un jugador desde el selector de cámara. No puede enviar movimiento, cambiar la sala, capturar, rescatar ni mantener conectado a un participante ausente.
- Tras la partida, el anfitrión prepara la revancha en la misma sala. Los abandonos, expiración y salas vacías liberan la pertenencia y retiran la sala del directorio.
- La cámara de juego mantiene el recorrido de los mapas ampliados y abre el encuadre: muestra más entorno sin agrandar al avatar. No se volvió a ampliar el tamaño del mapa en esta revisión.

## Integración y permisos

Se reutilizan `policias-core`, el renderer, la interfaz del juego, el pool PostgreSQL, las transacciones y el WebSocket de Qori. `chaseOnlineService` añade el ámbito de partidas libres mediante dos tablas nuevas. Los participantes comerciales, organizaciones, estadísticas y beneficios de activaciones no se trasladan al directorio público.

Los accesos de invitado tienen una audiencia y clave derivada propias. Los tickets WebSocket identifican ámbito, sala y rol; cada acción comprueba la pertenencia vigente. Los espectadores reciben tickets de solo lectura. Los listados excluyen las credenciales, las identidades de organizaciones y los campos internos de movimiento.

La migración `20261129001000_qori_chase_online.sql` es aditiva. Activa RLS, revoca acceso a `PUBLIC`, `anon` y `authenticated`, y añade índices para directorio, pertenencia y limpieza. Se verificaron esos permisos en producción antes de publicar el código. `scripts/chase-online-release.cjs` permite verificar o aplicar únicamente esta migración sin imprimir credenciales.

## Pruebas ejecutadas

168 pruebas aprobadas, ninguna omitida: reglas, 20 mapas, pisos y colisiones, capturas/rescates, cliente, conexiones reales HTTP/WebSocket sobre PostgreSQL local aislado, premios de activaciones y regresión de Cumbre.

Las comprobaciones nuevas cubren:

- Ocho invitados concurrentes y rechazo del noveno; colores y reserva de equipo contrario.
- Directorio, filtros, paginación, exclusión de privadas, ausencia de credenciales y permisos SQL.
- Inicio automático con dos personas, ingreso tardío rechazado y observación sin gastar cupo.
- Dos clientes y un espectador WebSocket: misma captura, resultado y revancha.
- Intento de movimiento desde espectador, falsificación de credenciales, sockets de otra sala y eventos de una ronda anterior.
- Desconexiones, cambio de anfitrión, salas vacías, nueva sesión y recuperación del acceso vencido.
- Interfaz del directorio, alias requerido, salas llenas, unión rápida, sala privada y enlace de espectador recuperable.

Los tres PNG de [policias-online](policias-online/) son renders nativos del motor, no capturas de navegador. Quedan pendientes la revisión visual manual en navegadores y dispositivos físicos, el balance con grupos humanos y pruebas de carga y latencia a escala internacional. Ofrecer acceso público por Internet no equivale a disponer de servidores en cada región. El transporte conserva su límite de 1.024 conexiones por proceso, con un máximo adicional de 64 espectadores por sala y 256 por proceso.

## Reproducción

Desde el checkout de entrega, con PostgreSQL QA en `127.0.0.1:55447`:

```powershell
& '../../.local-tools/node-v22.23.5-win-x64/node.exe' --test test/chaseOnline.integration.test.js test/chaseOnlineUI.test.js
& '../../.local-tools/node-v22.23.5-win-x64/node.exe' scripts/chase-online-proof.cjs
```

El primer comando crea o usa exclusivamente `qori_chase_online_qa`. El segundo usa la dependencia opcional de QA `@napi-rs/canvas`, que no se incorpora a producción.

`scripts/chase-online-live-smoke.cjs` es la comprobación explícita posterior al deploy: verifica el SHA, crea dos invitados temporales, observa la sala, espera el inicio automático y dirige al guarda mediante intenciones válidas hasta capturar al ladrón. Después comprueba la revancha y cierra la sala. No modifica posiciones en la base de datos ni toca premios. Su resultado se escribe en `tmp/chase-online-live.json` únicamente al terminar correctamente.
