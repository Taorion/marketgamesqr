# Proveedores en Qori Empresa

Acceso: Empresa → GOS → Proveedores. Disponible para propietarios y gestores con acceso vigente al portal; conserva los controles de acceso de Qori. No consume tickets.

## Operación

- **Resumen:** comprado y promedio de compras recibidas por período, participación por proveedor, evolución mensual, pedidos por recibir, saldos y vencimientos de todos los períodos. Moneda COP.
- **Directorio:** razón social, nombre comercial, tipo de documento/NIT, contacto, correo, teléfono, ciudad, dirección, web, categoría, productos/servicios, condiciones, responsable interno, próxima revisión, evaluación general y notas. Búsqueda, filtros, paginación y exportación CSV (hasta 10.000 resultados por exportación, con cantidad explícita).
- **Solicitudes:** enlace y QR propios de cada empresa, mensaje personalizable y apertura/cierre de convocatoria. Inscripción pública sin cuenta, consentimiento obligatorio, límite de intentos y prevención de duplicados por documento. La solicitud no modifica proveedores existentes. Aprobación/rechazo y motivo registrados en el historial.
- **Productos y precios:** ofertas con referencia, unidad/presentación, precio, impuesto adicional, pedido mínimo, plazo y vigencia. Historial de cambios de precio. Comparación de ofertas activas vigentes, con referencia y unidad visibles para evitar comparaciones engañosas.
- **Compras y documentos:** líneas con cantidad, precio, descuento e impuesto calculados por servidor. Fechas de documento, pago, entrega y vigencia; condiciones y notas. Cotizaciones recibidas, propuestas y contratos conservan sus datos originales. Búsqueda paginada de todo el historial.
- **Compras:** borrador → pedido confirmado → recepción completa, con evaluación de entrega. Solamente la recepción suma al comprado. La fecha del documento determina el período de compra; puntualidad se mide contra la fecha de recepción en Colombia. Se permite anular borradores y pedidos sin pagos; se conserva el historial. Una corrección comercial se registra anulando el documento elegible y creando uno nuevo.
- **Pagos:** parciales o totales con fecha, medio y referencia, confirmación explícita del operador, bloqueo de sobrepagos y protección contra reintentos/concurrencia. Registro manual: no ejecuta transferencias ni confirma pagos bancarios.
- **Archivo privado:** PDF, JPG y PNG, 5 MB por archivo y 100 MB por proveedor; adjuntos vinculables a documentos. Búsqueda paginada por nombre. No se expone ningún archivo en el formulario público.
- **Trazabilidad:** cambios de datos y estados, decisiones de inscripción, ofertas, compras, pagos y archivos. Archivar conserva el expediente.

## Datos y permisos

### Catálogo individual y comparación

La inscripción pública permite agregar, quitar y revisar hasta **100 fichas individuales** de productos y servicios. Cada ficha conserva nombre, referencia, descripción, presentación, precio base COP o «Requiere cotización», impuesto adicional, pedido mínimo, plazo, vigencia y condiciones. Se guarda junto con la solicitud y el PDF en una misma transacción; un reintento no duplica fichas ni precios. Los datos del catálogo no se mezclan con el perfil del proveedor. Se pueden editar desde su expediente.

En **Productos y precios**, la búsqueda por palabras ignora mayúsculas y tildes y consulta nombre, referencia, descripción y nombre común. Incluye filtros por producto/servicio, unidad y proveedores aprobados, pendientes o ambos; por defecto usa aprobados. Se excluyen ofertas inactivas, vencidas y proveedores rechazados, archivados o en pausa. Hay paginación y orden por precio equivalente, plazo o proveedor.

La comparación muestra base, impuesto, total por presentación y precio equivalente. Opcionalmente se indican un nombre común, unidad común y contenido: una bolsa de 500 g con precio base 20.000 y 19% de impuesto equivale a 47.600 COP/kg cuando su contenido es 0,5 kg. El mínimo y la diferencia se calculan sobre todos los resultados del grupo (mismo tipo, nombre común y unidad), independientemente de la página. No se presume equivalencia de calidad, marcas o alcance. «Requiere cotización» no se interpreta como precio cero, no participa en mínimos y no se importa automáticamente a una compra.

Validación adicional: inscripción de varias fichas desde móvil junto con PDF, aprobación y edición del catálogo, comparación entre dos proveedores con presentaciones diferentes, búsqueda de servicios sin precio y paginación de 45 ofertas. Se verifica rechazo de precios fijos omitidos, cantidades de comparación inválidas, catálogos mayores de 100 fichas y accesos de otra empresa.

La inscripción pública admite un **portafolio PDF opcional de hasta 5 MB, sin contraseña**. La solicitud y el archivo se guardan en una sola transacción. Se valida el contenido del PDF en el servidor; los reintentos no duplican el adjunto y una nueva inscripción con un documento ya registrado no añade archivos al expediente existente. La tarjeta de la solicitud indica si tiene archivos adjuntos; el portafolio se descarga desde Archivo privado. No requiere cambios de esquema ni una cuenta para el proveedor.

Migración `20261205130825_gos_suppliers.sql` compartida por `database/migrations` (runner de producción) y `supabase/migrations`. Tablas `business_suppliers`, `supplier_intake`, `supplier_offers`, `supplier_prices`, `supplier_records`, `supplier_payments`, `supplier_documents`, `supplier_events`.

Todas las tablas tienen RLS habilitado, sin concesiones a `public`, `anon` o `authenticated`; se operan mediante el backend. Consultas por empresa, claves foráneas compuestas y transacciones con bloqueos protegen las relaciones y saldos. El formulario público solamente devuelve nombre de empresa y mensaje de invitación. Los archivos se descargan autenticados como adjuntos y sin caché. No se usa almacenamiento local del navegador para expedientes. El cierre/cambio de sesión limpia la vista.

Las compras de proveedores se mantienen separadas de ventas/Revenue comercial e inventario. No generan entradas automáticas de existencias ni documentos contables/fiscales. El NIT se almacena como identificación; no se afirma validación externa. Los registros son operativos y no sustituyen la contabilidad.

## Validación

`test/suppliers.integration.test.js` usa exclusivamente PostgreSQL local `127.0.0.1:55441/qori_suppliers_qa`; para ejecutarlo, definir `SUPPLIERS_INTEGRATION=1`. Incluye cálculos, fechas, estados, inscripción y consentimiento, reintentos concurrentes, precios, saldos, archivos privados, RLS, aislamiento entre empresas y rutas HTTP con roles reales.

Prueba de navegador sobre la aplicación real y datos locales: abrir desde GOS, revisar expediente, crear compra desde catálogo, confirmar pedido, preparar QR e inscripción pública desde móvil. Vista de 390 × 844 sin desbordamiento del módulo; diálogo con desplazamiento interno y acción de guardar alcanzable. Capturas y resultados locales en `tmp/suppliers-qa` (no se publican credenciales de pruebas).
