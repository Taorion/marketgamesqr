# Rampas: volumen y orden de dibujo

Se corrigió el renderer sin cambiar la geometría, las alturas ni la simulación del servidor.

- Las rampas tienen una base triangular sólida con mampostería y sombra; ya no son una lámina flotante.
- La entrada trasera se dibuja antes de su terraza y la delantera después. Una pendiente trasera cuya cara superior queda de espaldas a la cámara no se pinta invertida sobre el piso alto.
- Los laterales y barandillas cercanas participan en el orden de profundidad, en segmentos, igual que los muros. Sus texturas se recortan dentro de su contorno.
- El piso alto oculta la parte del avatar que queda detrás al subir por la entrada posterior. Una silueta tenue y el indicador conservan su ubicación, sin dibujar sus pies sobre el piso antes de llegar.
- El selector utiliza miniaturas regeneradas y ambas entradas del juego cargan la nueva revisión.

Resultado: **39 pruebas aprobadas, sin fallos ni omisiones**. Las pruebas específicas comparan píxeles para asegurar que la rampa posterior no sobrescribe el piso alto, verifican el volumen opaco de ambos tipos de rampa y la ocultación de los pies detrás del rellano. Se comprueban dos ejes y alturas 2, 3 y 4. Las pruebas de elevación recorren las 120 rampas de los veinte mapas en ambos sentidos con ambos equipos y comprueban colisiones, captura, rescate y revancha.

```powershell
node --test test/chaseRampArt.test.js test/chaseElevation.test.js test/chaseArt.test.js test/chaseWorldsArt.test.js test/chaseWorlds.test.js
node scripts/chase-ramp-proof.cjs
```

La comparación [antes](policias-ramps/before.png) / [después](policias-ramps/after.png) muestra las seis combinaciones de eje y altura. Las imágenes `lower.png`, `middle.png` y `upper.png` muestran al personaje durante una subida. Son renders nativos del juego, **no capturas de navegador**. Sigue pendiente una comprobación interactiva en navegador y teléfono.
