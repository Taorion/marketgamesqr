# Arte y animación · Guardas y Rufianes v10

Esta entrega reúne el rediseño completo de interfaz y una nueva revisión del renderer isométrico. No cambia la geometría física ni las reglas del servidor.

## Cambios visibles

- Personajes: bordados, solapas, cota de malla, hebillas que oscilan, bufandas con dos movimientos, cadenas de prisión y reposo menos rígido. Se conservan los ocho colores personales y la distinción entre casco y antifaz.
- Dirección: el personaje conserva hacia dónde miraba al detenerse. Esta memoria visual se elimina al cambiar de ronda o al salir el participante.
- Arquitectura: buhardillas con ventanas iluminadas y cubiertas de pizarra en el burgo y los barrios victorianos.
- Jardines: fuentes escalonadas, chorros, gotas y ondas. Otoño: aspas de molino. Relojero: engranajes giratorios. Biblioteca: libros con páginas animadas. Castillo: antorchas.
- Ambiente: lluvia y reflejos, nieve, auroras, luciérnagas, siluetas de aves y bruma según el mundo. Las capas decorativas no alteran colisiones ni capturas.
- Cámara móvil: seguimiento basado en tiempo transcurrido, para reducir diferencias entre frecuencias de actualización.
- Movimiento reducido: las nuevas animaciones ambientales y decorativas se estabilizan cuando el sistema solicita reducir movimiento.

## Evidencia y límites

`policias-art-v10/` contiene imágenes del renderer real con estados deterministas de QA: nueve escenarios, una hoja de poses, captura/rescate y encuadre móvil. Son renders de prueba, no capturas de una sesión de navegador ni de jugadores reales. Burgo, poses y jardín fueron inspeccionados visualmente.

Las nueve pruebas de arte pasaron: veinte mundos distintos, ocho colores, doce poses de carrera, ocho direcciones, estados de prisión, eventos que expiran, ausencia de mutaciones de simulación, memoria de orientación y reutilización de superficies. El seguimiento móvil se comprueba con el renderer; queda pendiente la interacción visual en un teléfono físico.

El informe `policias-art-v10/render-check.json` compara el renderer con la versión a07e994a bajo Skia local con ocho personajes: 60 cuadros medidos por versión. No equivale a FPS de Chrome ni a rendimiento en móviles. No se detectó un empeoramiento en esa ejecución; los tiempos dependen del equipo y carga.

La comprobación visual de navegador quedó limitada por el bloqueo de la herramienta de control al no poder verificar la URL activa. Esto no se presenta como validación de lanzamiento público completo.

## Reproducción

Con la dependencia opcional de QA `@napi-rs/canvas@1.2.1` instalada en `tmp/chase-art-tools`:

```powershell
node scripts/chase-animation-proof.cjs
node scripts/chase-world-thumbnails.cjs
node --test test/chaseArt.test.js test/chaseWorldsArt.test.js
```

Los recursos se generan con código propio. No se necesitan claves, descargas de imágenes ni servicios externos en producción.
