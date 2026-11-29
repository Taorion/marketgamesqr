# Corrección de la superposición del muro posterior

La captura del usuario mostraba un muro vertical sobre la parte alta de las rampas delanteras del Burgo. La corrección anterior añadió volumen y cambió el dibujo del suelo, pero no eliminó este defecto: la segunda pasada de muros volvía a pintar sobre la pendiente. Las pruebas con plataformas cuadradas de seis unidades no reproducían la superposición de las plataformas rectangulares del mapa real.

El arreglo recorta de cada sprite de muro la proyección exacta de la superficie de su rampa delantera, antes de almacenar la máscara alfa. Así se conserva la mampostería fuera del paso y se evita que el orden basado en `x + y` de un muro largo oculte una rampa situada delante. El recorte se prepara una vez por escenario; no introduce máscaras nuevas en cada fotograma.

No cambia la simulación, las colisiones, las alturas, el ancho del paso ni las reglas de captura y rescate.

## Verificación

La prueba añadida utiliza las tres plataformas rectangulares reales del Burgo, incluidas las marcadas en la captura. Compara píxeles interiores de cada pendiente con una referencia donde se omite únicamente la capa de muros de la terraza: añadir el muro posterior no debe cambiar esos píxeles.

Resultado: **19 pruebas aprobadas, sin fallos ni omisiones**, incluidas animación, los veinte escenarios y movimiento en las 120 rampas. La comprobación negativa sobre `577d43eb` encontró respectivamente 12, 6 y 16 píxeles incorrectos entre 77 muestras por plataforma; con el arreglo todas las muestras coinciden con la referencia.

```powershell
node --test test/chaseRampArt.test.js test/chaseElevation.test.js test/chaseArt.test.js test/chaseWorldsArt.test.js
node scripts/chase-ramp-wall-proof.cjs
```

La [comparación antes/después](policias-ramp-wall/comparison.png) utiliza el renderer anterior `577d43eb` y el corregido sobre el mismo mapa real. Es un render de Canvas nativo, no una captura de navegador. La revisión interactiva en navegador sigue pendiente.
