# Recuperación de contraseña Customer — 2026-12-08

El acceso «Olvidé mi contraseña» reutilizaba la creación de contraseña y pedía la clave antes de comprobar el correo. Ahora solicita únicamente el correo. Solo una cuenta activa existente recibe un enlace; la respuesta visible no revela si una dirección está registrada.

## Implementación

- `customer-web/auth-access.js`: formulario de correo independiente, envío, errores, reintento y vuelta al inicio de sesión.
- `customer-web/app.js`: entrada directa `#password-recovery`. `index.html` actualiza las versiones de los dos scripts.
- `customer-web/reset-password.html` y `.js`: inspección del enlace antes de mostrar los campos de contraseña. El token se retira de la URL y no se guarda en almacenamiento del navegador.
- `backend/src/routes/customerRoutes.js`: POST `/api/customer/auth/web/password/reset/{request,inspect,complete}`, validación estricta, protección de origen y respuestas privadas sin caché.
- `backend/src/services/customerPasswordResetService.js`: token aleatorio, hash en base de datos, vencimiento de 30 minutos, un solo uso, invalidación de enlaces anteriores, bloqueo transaccional contra uso simultáneo y cierre de sesiones anteriores. La cuenta y sus movimientos financieros conservan sus identificadores.
- `customerAuthService.js`: correo por el transporte Resend y remitente existentes; un error de entrega invalida el enlace emitido. `customerPasswordService.js` reutiliza el límite de intentos existente.

## Migración y configuración

`20261208191500_customer_password_reset_links.sql`, en `database/migrations` y `supabase/migrations`, añade una tabla privada con RLS sin permisos directos para `anon`/`authenticated`. No modifica datos históricos. El arranque de Render ejecuta `npm run db:migrate` antes del servidor.

Reutiliza `PUBLIC_APP_URL`, `RESEND_API_KEY` y `CONTACT_MAIL_FROM`. El enlace siempre apunta al origen configurado, nunca al Host proporcionado por el solicitante. El buzón local de pruebas solo se habilita explícitamente con la base QA de loopback y fuera de producción.

## Validación

36 pruebas aprobadas en nueve archivos:

`customerPasswordReset.integration.test.js`, `customerPasswordResetUI.test.js`, `customerPasswordOAuth.integration.test.js`, `customerRegistrationGate.integration.test.js`, `customerRegistrationGateUI.test.js`, `customerFinanceBooksUI.test.js`, `customerWorkspaceUI.test.js`, `customerSessionGuard.test.js`, `customerSessionWorker.test.js`.

Incluyen cuentas inexistentes, origen incorrecto, enlace inválido/vencido/reemplazado, doble envío simultáneo, revocación de sesiones, contraseña anterior rechazada, nueva contraseña aceptada, finanzas conservadas, RLS, error del transporte, solicitudes tardías de interfaz, registro y OAuth existentes. Se actualizaron dos expectativas de registro que precedían a los portales públicos y a la exploración independiente del saldo inicial; ambos fallos se reprodujeron en la versión base antes de ajustarlas.

Sintaxis de los siete JS de producción modificados y `git diff --check`: correctos. Migración ejecutada en PostgreSQL QA local. Revisión visual del correo inicial y enlace inválido en navegador a 390 × 844: acciones visibles y contenido dentro del ancho.

Una ejecución adicional de `customerPortalUI.test.js` mantiene tres fallos anteriores al cambio, reproducidos también en la versión base `b455e588`: dos fixtures no cargan `QoriSessionGuard` y otro no define `activationStudioPreview`. No se modificó esa suite ni se presenta como aprobada.

No se enviaron correos a cuentas reales ni se modificaron contraseñas reales. La entrega se probó con buzón local y transporte simulado; la recepción en una bandeja real queda sin comprobar.

## Recorrido manual

1. Abrir Customer, elegir «Olvidé mi contraseña» e introducir el correo de una cuenta existente.
2. Abrir el enlace recibido: solo entonces aparecen nueva contraseña y confirmación.
3. Guardar e iniciar sesión con la nueva contraseña; comprobar que las finanzas y negocios permanecen.
4. Reabrir el enlace usado o vencido: debe ofrecer solicitar otro, sin permitir un segundo cambio.
