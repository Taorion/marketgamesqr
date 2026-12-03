# Editor visual de activaciones

El estudio permite componer la bienvenida, los datos, el juego y la entrega de una activación. El modo de prueba utiliza los formularios y juegos existentes, sin registrar participantes ni emitir beneficios.

## Uso

1. Abre una activación en el estudio o entra a `/empresa/?studio=demo` para explorar.
2. Elige una pantalla y una plantilla en **Diseños**. Hay seis composiciones con tipografías, colores y posiciones propias.
3. En **Elementos**, añade texto, tu logo, imágenes o formas. Selecciona un elemento en el lienzo o en **Capas**.
4. Arrastra para mover; usa el control de la esquina para cambiar tamaño. Las propiedades permiten elegir letra, tamaño, peso, alineación, color, posición, opacidad y esquinas.
5. Usa las capas para cambiar el orden, ocultar, duplicar, bloquear o eliminar elementos. Las flechas mueven el elemento seleccionado; Mayús aumenta el desplazamiento. Deshacer y rehacer recuperan cambios del diseño.
6. Ajusta la tipografía de preguntas y respuestas, los botones y los colores generales. Puedes compartir la composición entre las cuatro pantallas.
7. Pulsa **Probar** para recorrer la experiencia y **Guardar diseño** para conservarla. En la demo se guarda en ese navegador; en el portal se utiliza el flujo de borrador o revisión de la activación.

El logo subido se aplica a las cuatro pantallas. Las imágenes admiten PNG, JPG y WebP de hasta 8 MB y se optimizan antes de incorporarse al diseño. Cada pantalla admite hasta 24 elementos. Las fuentes remotas tienen alternativas locales si no pueden descargarse.

## Persistencia y compatibilidad

El documento vive en `visual_config.design`, con versión, estilo general y composiciones por pantalla. El borrador privado conserva otra copia para restaurar el editor. La página pública recibe el diseño, pero no `builder_draft` ni sus respuestas privadas. Las activaciones que no habilitan el diseño personalizado mantienen su presentación existente.

Los cambios no requieren migraciones. La entrega del beneficio, la evaluación y los límites siguen utilizando los servicios existentes.

## Verificación

- 15 pruebas focalizadas: modelo, renderizado, contenido seguro, separación del borrador privado, navegación entre pantallas, compatibilidad con trivia y editor anterior.
- Navegador a 1500 × 980 y 390 × 844: texto, tipografía, arrastre, tamaño, bloqueo, deshacer/rehacer, copia entre pantallas, subida de logo, recuperación del borrador y recarga de la demo.
- Página pública con respuesta de prueba: logo y composición persistidos renderizados por los archivos reales de la activación.
- Las pruebas del flujo público utilizan datos simulados; no crean participantes, pagos ni premios reales.
