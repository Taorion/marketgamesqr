# Acceso de soporte a Qori Empresa

Desde **Admin → Cuentas Qori → Empresas y empresarios → Administrar → Entrar para asistir**, el superadmin escribe el motivo y abre el portal de esa empresa. No necesita conocer ni cambiar la contraseña del cliente.

El aviso **Modo soporte** identifica la empresa, el administrador y el tiempo restante. **Finalizar y volver a Admin**, o **Cerrar sesión**, revoca la asistencia en el servidor y regresa al panel administrativo. La sesión habitual de Admin y las del cliente se conservan. Cerrar solamente la pestaña no equivale a finalizar: el acceso vence automáticamente a los 30 minutos.

## Permisos y límites

- Solo las identidades administrativas autorizadas por `adminAccessPolicy`, con rol superadmin, pueden iniciar asistencias.
- La identidad real del administrador permanece como `app_users.id`; el permiso efectivo es `BUSINESS_OWNER`, para una sola empresa, sin rol de plataforma ni permiso de canje entre empresas.
- Cada petición revalida al administrador, la versión de su contraseña, la sesión de soporte y la empresa. Una sesión finalizada, vencida o cuyo acceso fue retirado deja de funcionar.
- Los cambios operativos son reales y respetan los permisos y límites del plan de la empresa. El soporte no activa suscripciones ni rehabilita empresas suspendidas o archivadas.
- Las contraseñas y la gestión de usuarios no se modifican mediante la sesión de soporte; esas operaciones siguen en Admin.
- El historial administrativo de la empresa muestra `SUPPORT_SESSION_STARTED` y `SUPPORT_SESSION_ENDED`, con actor, motivo y vencimiento. Las escrituras que guardan el usuario actuante conservan el ID del administrador.

## Implementación

`POST /api/admin/accounts/businesses/:id/support` crea un JWT de 30 minutos y una entrada en `qori_commercial_audit`. `POST /api/auth/support/end` registra la revocación. Las consultas usan la clave primaria del evento y el índice existente por entidad. No requiere migraciones ni una nueva clave de entorno.

El token se guarda en `sessionStorage` con una clave exclusiva para la asistencia. La URL contiene únicamente el identificador de sesión: no sirve para entrar desde otro navegador y no contiene credenciales. No se reemplazan el token ni la cookie del portal habitual.

## Validación local

Las pruebas `test/adminSupport.integration.test.js` usan únicamente PostgreSQL local `127.0.0.1:55441/qori_customer_qa`. Comprueban autorización, aislamiento, preservación de credenciales, auditoría, revocación, vencimiento, cambios de permisos y restricciones de planes gratuitos.

`test/adminSupportUI.test.js` comprueba el formulario de asistencia, el almacenamiento separado, el aviso de soporte y el reintento al fallar el cierre. La navegación real y la revisión visual quedaron pendientes: la herramienta de control del navegador se detuvo al no poder verificar su URL en Windows.

La revisión final sobre el árbol de publicación pasó 29 pruebas de soporte, cierre de sesión y regresiones de Admin. `test/portalLogout.test.js` comprueba el cierre habitual y la finalización de soporte, incluido el error con reintento.

En celular, **Cerrar sesión** permanece visible en el encabezado junto a la acción principal, con un área táctil de 44 px. Se corrigió la regla anterior que ocultaba todos los controles excepto «Nuevo lead». La sesión normal utiliza el mismo cierre de escritorio y la de soporte regresa a Admin.

La publicación sigue GitHub → Render. Confirmar el SHA exacto en `/api/version`, la salud en `/api/health`, las rutas `/admin/` y `/empresa/`, y los archivos versionados de soporte y controles de sesión. La revisión visual a 390 × 844 continúa pendiente por falta de acceso al servicio de navegador.
