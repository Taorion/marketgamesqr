# Distribución por calles en todos los escenarios

Las versiones nuevas web y escritorio solicitan `layout_revision: 4`. El catálogo completo de veinte escenarios usa la misma geometría compartida de barrios, calles, plaza y miradores. La historia del programa independiente incluye 100 niveles de Rufián y 100 de Guarda; los 200 reutilizan estos mapas y su navegación. Libre ofrece los veinte escenarios.

El servidor admite la revisión 4 en creación, listado, entrada, espectadores HTTP/WebSocket, inicio y revancha. También se habilita desde las activaciones de Qori, con el mismo aislamiento y permisos existentes. Las páginas cambian sus versiones de recursos para descargar el núcleo y los controles compatibles.

Las salas persistidas 2/3 permanecen intactas. Los clientes antiguos no ven ni pueden entrar a salas que no saben simular. No se cambia la geometría de una partida ya comenzada ni se borran salas o resultados. Para usar la distribución nueva se crea una sala con el cliente actualizado.

Validación local: 100 pruebas de mapas, reglas, elevaciones, interfaz, salas públicas y salas de activación. Incluyen creación en los veinte escenarios, rechazo de clientes incompatibles, espectadores y revancha. Los hashes de mapas 2/3 comprueban que las geometrías anteriores no cambian.

La entrega independiente 0.31.0 incluye el inventario verificable de los 200 niveles, comprobación de los veinte escenarios en Electron y las capturas en `docs/qa/all-levels`. La prueba automatizada no sustituye una campaña humana completa.
