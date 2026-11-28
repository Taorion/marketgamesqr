# Guardias y Rufianes: dirección medieval de las referencias

## Cambios

Las imágenes QoriMedieval1, QoriMedieval2 y QoriMedieval3 suministradas por el usuario orientan esta revisión: arquitectura medieval con madera y yeso, cubiertas de terracota y pizarra, vegetación orgánica, materiales envejecidos y figuras humanas pequeñas. No se copiaron edificios recortados de esas imágenes.

El renderer combina un nuevo atlas pictórico original de seis objetos con el terreno y la animación de Qori. Incluye posada Tudor, botica de pizarra, vivienda de yeso con franja azul, torre almenada y dos árboles. Burgo, Victoriano y Canales usan las tres viviendas; Castillo usa la torre; Bosque, Otoño y las jardineras usan el follaje. Los demás biomas conservan sus monumentos particulares y reciben el terreno, materiales y personajes revisados. No se presentan los veinte mapas como veinte atlas pictóricos nuevos.

Cada fachada se ajusta a los vértices del obstáculo existente, manteniendo las paredes verticales. La máscara alfa del recurso participa en el orden de profundidad y en la transparencia de edificios que ocultan personajes. La descarga del atlas se comparte entre escenarios; si tarda o falla, funciona el renderer procedimental. Cuando termina la descarga se reconstruye una sola vez el escenario actual, sin alterar la ronda.

Los personajes tienen proporciones más esbeltas, piernas articuladas, doce fases de carrera, ocho orientaciones, casco de guarda y antifaz de rufián. Conservan los ocho colores individuales, prisión, indicador propio y nombres. Los materiales del suelo incluyen adoquines irregulares, juntas alternadas, hierba, tierra, musgo y mampostería de terrazas. Se mantiene la cámara amplia que sigue al jugador y la simulación existente: no cambia ningún mapa físico, velocidad, captura, rescate, sala o resultado.

## Recursos y procedencia

- Atlas para el cliente: `activacion/chase-art/medieval-atlas-v1.webp`, 1536 × 1024, con transparencia.
- Generado mediante la herramienta integrada `image_gen`, usando la habilidad `imagegen`; sin API ni CLI alternativo. El WebP es una conversión de entrega del original generado, sin recortes manuales ni modificaciones creativas posteriores.
- Prompt exacto: [MEDIEVAL_ART_PROMPT.md](MEDIEVAL_ART_PROMPT.md).
- Veinte miniaturas del selector regeneradas desde el renderer real; ambas entradas cargan la revisión nueva.

## Comprobación reproducible

La batería completa pasó 171 pruebas, sin fallos ni omisiones: reglas, salas HTTP/WebSocket, aislamiento, rescates, revancha, mapas, arte, interfaz, contratos de activaciones y regresión de Cumbre. Se repitieron las comprobaciones de arte tras convertir el atlas a WebP. El recurso de entrega pesa 692.632 bytes frente a 2.880.094 bytes del PNG original.

Desde el checkout, con Node disponible:

```powershell
node --test test/chaseArt.test.js test/chaseMedievalArt.test.js test/chaseWorldsArt.test.js
node scripts/chase-medieval-proof.cjs
node scripts/chase-world-thumbnails.cjs
```

Las pruebas gráficas requieren la dependencia opcional `@napi-rs/canvas@1.2.1` en `tmp/chase-art-tools`; el juego en producción no la necesita. Las pruebas comprueban colores y equipos, movimiento animado, inmovilidad con movimiento reducido, cámaras de jugador/espectador, escenarios, ausencia de mutaciones del estado, superficies acotadas, transparencia del atlas y carga tardía/fallida.

Las ocho imágenes de [policias-medieval](policias-medieval/) provienen del renderer real ejecutado en Canvas nativo. Incluyen barrio, persecución, prisión, bosque, castillo, canales, móvil y hoja de personajes. **No son capturas de un navegador.** `render-check.json` registra tiempos de dibujo en ese entorno; no representa FPS de un teléfono ni latencia multijugador.

## Prueba manual

1. Entrar a `/jugar/guardias-y-rufianes/`, crear una sala y elegir Burgo del Farol.
2. Entrar desde otra sesión con otro apodo; revisar casco/antifaz y colores, perseguir alrededor de posada y botica y subir una terraza.
3. Capturar, observar la prisión y preparar una revancha. Entrar también como espectador y cambiar la cámara.
4. Comparar Bosque, Castillo y Canales. Revisar móvil, carga con conexión lenta y visibilidad detrás de edificios.

Pendiente: revisión interactiva de esta revisión artística en navegador y dispositivos físicos. Las imágenes nativas y las pruebas automatizadas no sustituyen esa comprobación.
