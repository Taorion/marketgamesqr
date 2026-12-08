# Customer: finanzas personales y portales por negocio

Fecha: 2026-12-08. Alcance: Customer web y Empresa. El usuario autorizó el despliegue después de pedir conservar las finanzas como núcleo y profesionalizar CSS. La entrega se aisló desde origin/main 43dba171, conservando Invoice, Play, proveedores, alianzas y los cambios de producción. No se modificaron materiales de vendedores. La comprobación del SHA público se realiza después del push; este documento describe el código y la validación local del commit.

## Auditoría y decisiones

Stack verificado: Node 22, CommonJS, Express 5, PostgreSQL mediante `pg`, Zod y JavaScript del navegador. Customer operativo está en `customer-web/`; no se sustituyó por el prototipo Expo de `apps/customer`. No se encontraron instrucciones AGENTS.md aplicables durante la inspección.

| Capacidad | Qué existía | Qué faltaba | Reutilización / cambio |
|---|---|---|---|
| Negocio, sucursal, CRM | `businesses`, `branches`, `players`, contactos comerciales | Portal de cliente independiente del CRM | Conservados; controlador canónico `backend/src/controllers/businessPortalController.js` |
| Identidad Customer | Sesiones propias, documento confirmado, `customer_relationships`, invitaciones aceptadas | Separar identidad de suscripción al portal | `customerAuthService.js`, `customerService.js`; nueva membresía explícita |
| Descubrimiento | `customerExploreService.js`, publicaciones y directorio | Mis negocios y Explorar como accesos principales junto al inicio financiero | `customerPortalService.js`, `customer-web/business-portals.js` |
| Marca y publicación | Configuración empresarial y publicaciones | Borrador, versión publicada, módulos, enlace y QR | `customer_portal_settings`; editor `empresa/js/customer-portal.js` |
| Productos y menú | `smart_catalogs`, inventario, `/c/:slug` | Acceso dentro del portal | Se enlaza la vitrina canónica del negocio |
| Compras y pedidos | `business_sales`, `catalog_orders.sale_id`, enlace privado del pedido | Vista por negocio y reclamación del pedido | Se conserva la venta original; `customer_order_claims` valida el token privado |
| Puntos y sellos | Afiliaciones, `affiliate_point_ledger`, programas/ciclos/eventos de sellos | Efectos de fiado, pago y corrección | Se usan las reglas originales y los motores existentes |
| Activaciones / promociones | Publicaciones, actividades y beneficios existentes | Secciones comunes dentro del negocio | Filtrado por negocio, módulos y plan; no se creó otro motor de juegos |
| Fiados y abonos | Venta pagada/pendiente y ajustes de compra | Pagos parciales y saldo comercial explícito | `business_sale_settlements`, `business_sale_payments`, ajustes canónicos |
| Finanzas personales | Libros contables, gastos manuales, cajas, patrimonio | Separar consumo de salida de dinero y asignar pagos mixtos | `customerFinance*`, `customerCashBoxService.js`, asignaciones privadas de pagos |
| Archivos | `customer_receipts` privado en PostgreSQL | Soportes compartidos y solicitudes al comerciante | Se amplía la misma tabla; validación de contenido con sharp/pdf-lib |
| Notificaciones / sincronización | Bandeja persistente y actualización al enfocar | Avisos de pagos, devoluciones y recibos | `customer_benefit_notifications`; lectura sin caché y actualización cada 60 s sin sobrescribir formularios modificados |

La cuenta, la ficha CRM, la membresía del portal y la inscripción en un programa son entidades diferentes. La migración no convierte contactos en suscriptores ni reclama datos por nombre o teléfono. Vincularse no genera una suscripción de pago.

## Código implementado

- `backend/src/routes/customerPortalRoutes.js`, montado desde `backend/src/app.js`: API pública de presentación, API Customer y API Empresa con autenticación, rol, negocio, sucursal y capacidades.
- `backend/src/services/customerPortalService.js`: borrador/publicación, concurrencia por versión, búsqueda, altas/bajas idempotentes, composición de módulos y reclamación del pedido por token.
- `backend/src/services/customerCommerceService.js`: venta canónica, pagos firmados, correcciones de importe, devoluciones, saldo, clasificación privada y proyección financiera. Los pagos negativos representan dinero efectivamente devuelto; reducir una compra no declara que ese dinero ya se devolvió.
- `backend/src/services/customerReceiptService.js`: adjuntar desde ambos portales, solicitar/cancelar/atender, deduplicar y descargar con autorización. JPEG, PNG, WebP y PDF, máximo 5 MB; no hay enlaces públicos permanentes. Los adjuntos personales siguen separados.
- `customer-web/business-portals.js` y `.css`, integrados en `app.js` e `index.html`: Mis negocios, Explorar, portal común, compras, cuenta, pedidos, recibos y bolsillos. Se conserva el destino durante acceso y registro. La preparación financiera solo se exige para las áreas de finanzas.
- `empresa/js/customer-portal.js` y `empresa/css/customer-portal.css`, integrados desde `empresa/index.html` y `customer-workspace.js`: Portal para clientes, vista previa, QR, Cuentas por cobrar, pagos mixtos, correcciones, reportes y recibos. Búsqueda y paginación del historial; las solicitudes pueden abrir su venta aunque no esté en la página actual.
- Se adaptaron `customerService.js`, `customerFinance.js`, `customerFinanceBooks.js`, `customerFinanceSetupService.js`, `customerWealthService.js`, `customerCashBoxService.js`, `customerMovementHistoryService.js`, `customerAutomaticPurchaseService.js` y sus pantallas para no duplicar consumo ni dinero.

El ejemplo de $40.000 fiados y $15.000 abonados produce una compra por $40.000, pagos por $15.000 y deuda por $25.000. Con saldo inicial personal de $100.000, el dinero disponible queda en $85.000. Reasignar el bolsillo no cambia ninguna de esas cifras.

## Presentación y preservación financiera

`customer-web/app.js` mantiene el inicio en `#home` con el panel financiero completo; `#money` permanece compatible. La navegación principal ofrece Mis finanzas, Mis negocios, Explorar y Perfil. Ir a un negocio y volver conserva el bolsillo activo. Se mantienen captura rápida, gastos detallados, ingresos, cajas, efectivo, ahorro, patrimonio, deudas, simulador, mercado, metas, presupuestos y recibos personales.

`customer-web/customer-experience.css`, `customer-web/business-portals.css` y `empresa/css/customer-portal.css` incorporan jerarquía tipográfica, tarjetas, formularios, estados de foco, navegación móvil y diálogos con desplazamiento interno. Los estilos se limitan a sus contenedores; los colores financieros positivo/negativo permanecen.

El resumen separa `consumption_minor` de `spent_minor` (salidas efectivas), devoluciones y saldo pendiente. La proyección usa pagos efectivos menos devoluciones más compromisos pendientes: el abono de $15.000 y el saldo de $25.000 suman $40.000, no $65.000. Los sellos requieren confirmación explícita según la regla vigente de producción; una venta sola no entrega un sello. La prueba enlaza el sello confirmado a la venta original y valida reintentos y anulación.

## Migración y configuración

Migración incremental: `supabase/migrations/20261208153533_customer_business_portals.sql`, con copia idéntica en `database/migrations/20261208153533_customer_business_portals.sql`. Incluye RLS sin acceso directo de anon/authenticated a las nuevas tablas, claves de idempotencia, índices y protección contra reasignar la identidad de compras entregadas.

Aplicar la migración **antes** de arrancar este código en un entorno autorizado. No necesita credenciales bancarias, servicio OCR ni un nuevo bucket público. Reutiliza PostgreSQL, las sesiones y el mecanismo de notificaciones. `PUBLIC_APP_URL` determina el enlace y QR. La migración no publica automáticamente ningún negocio.

En esta ejecución se utilizó únicamente `qori_customer_qa` en `127.0.0.1:55441`, con datos ficticios. `scripts/customer-portals-local-setup.cjs` prepara esa base local y no lee una URL de producción. No usar este preparador como migrador productivo: el proyecto conserva su `npm run db:migrate` para entornos ya configurados y autorizados.

## Repetir la comprobación

Desde la raíz, con Node 22 y PostgreSQL local preparado:

```powershell
node scripts/customer-portals-local-setup.cjs
node scripts/check-customer-portals.cjs
node scripts/preview-customer-portals.cjs
```

Los scripts de prueba fijan explícitamente la base local mencionada. En esta máquina se usó adicionalmente `tmp/node22-customer.exe` (Node 22.12.0 del distribuidor oficial), porque el `node` global era 20.19.3. No se cambió la instalación global.

Vista Customer: `http://127.0.0.1:3053/__dev/customer`. Vista del módulo Empresa: `http://127.0.0.1:3053/__dev/business`. Son accesos locales para las cuentas ficticias de las pruebas, solo disponibles al ejecutar el script de preview; no están montados en el servidor del producto.

Recorrido manual con dos negocios y un cliente:

1. En cada Empresa, abrir el área Customer → **Portal para clientes**. Elegir nombres, colores y módulos distintos; guardar borrador, revisar vista previa y publicar localmente.
2. En Customer abrir el enlace/QR, entrar con la misma cuenta y suscribirse a ambos. Verificar las dos tarjetas de Mis negocios.
3. En cada Empresa, buscar la cuenta Customer y usar **Conectar compras y tarjetas existentes**. Verificar identidad con el procedimiento del negocio. El cliente acepta la invitación y autoriza las compras. La mera suscripción no hace esta conexión.
4. En Empresa → **Cuentas por cobrar y recibos**, registrar $40.000 con pago inicial 0. Consultar esa misma compra dentro del negocio en Customer; el otro portal no la muestra.
5. Registrar abono de $15.000. Comprobar compra $40.000, pagos $15.000, pendiente $25.000 y una sola compra en finanzas. Elegir un bolsillo privado o dividir el pago; cambiarlo de nuevo y comprobar que no se generan movimientos.
6. Desde la compra en Customer, adjuntar soporte compartido y solicitar recibo. En Empresa atender la solicitud con otro archivo. Verificar autor/procedencia, estado y descargas de ambos lados. Un archivo personal adjunto a un gasto manual sigue sin estar disponible para Empresa.
7. Registrar corrección con motivo; si corresponde devolver dinero, registrar además la devolución efectiva. Revisar el historial de ajustes, saldo, puntos y sellos. Probar el reporte de diferencias del cliente y localizarlo en Empresa.
8. Darse de baja y volver a suscribirse. Verificar mismos identificadores, registros y obligaciones. Deshabilitar un módulo y comprobar que sus datos siguen almacenados.

## Pruebas y límites de la evidencia

`scripts/check-customer-portals.cjs` comprueba sintaxis, igualdad de migraciones y pruebas HTTP/PostgreSQL de portales, captura automática, aislamiento de cuenta, finanzas, libros, cajas, preparación financiera, pedidos, invitaciones y beneficios. Guarda la salida en `tmp/customer-portals-qa/tests.log`.

`test/customerBusinessPortals.integration.test.js` prueba dos negocios, identidad independiente, publicación, concurrencia, venta fiada, abono, pagos mixtos, bolsillos, recibos, solicitudes, permisos de usuario/empresa/sucursal, bajas, correcciones, devoluciones, puntos y sellos reales. `test/customerPortalMigration.integration.test.js` reconstruye el esquema anterior en una transacción local, aplica la migración, compara registros/contenido y revierte toda la comprobación.

Resultado final de la entrega aislada: **198 pruebas aprobadas, 0 fallos**, Node 22.12.0 / PostgreSQL 18: 102 de integración y servicios, 61 de interfaces financieras y navegación, y 35 de planes/reglas de puntos. Se aplicaron primero todas las migraciones actuales de producción al entorno QA local. Se actualizaron fixtures antiguos para incluir la sesión verificada y la compra exigida por los sellos. `git diff --check` pasó. Avisos de Fontconfig y CommonJS/ESM no impidieron las pruebas.

Se inspeccionaron Customer y el editor Empresa en Brave a 390 × 844, además de la vista financiera en escritorio. Se verificaron inicio financiero, dos negocios, portal particular, marca, compras, navegación, cierre del diálogo y botones de guardar/publicar alcanzables mediante desplazamiento interno, sin desbordamiento horizontal visible. Brave bloqueó el script de cookies por su filtro local; el resto de la aplicación funcionó. Esto no equivale a una prueba de cámara en un teléfono físico ni a recorrer todos los juegos y medios de autenticación en un dispositivo real.

Límites operativos explícitos:

- El adjunto compartido desde Empresa exige que la compra ya tenga un destinatario Customer verificado y aceptado. Las ventas anteriores sin cuenta se conservan y pueden conectarse posteriormente.
- Al corregir una compra, se ajustan sus puntos con las reglas guardadas y se invalidan sus sellos para revisión por el negocio; no se inventa un desglose de productos devueltos. La reposición de inventario físico exige el proceso existente del negocio.
- La vista previa muestra marca, módulos y estructura sin simular compras privadas. El ensayo visual de Empresa utilizó el módulo real con una sesión local de pruebas; no se hizo un nuevo login completo del portal Empresa.
- Se conserva el OCR existente como ayuda independiente; no se añadió OCR ni se necesita para subir/consultar recibos.
- No se ejecutó una prueba de carga masiva ni se crearon ventas de prueba sobre cuentas reales. El despliegue autorizado usa la migración incremental del repositorio; no se ejecutan migraciones destructivas ni se publican portales empresariales automáticamente.
