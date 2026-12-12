# E2E de MapIt

Con el stack completo iniciado (`pnpm dev`), ejecutar desde la raíz:

```powershell
pnpm e2e --workers=2
pnpm --filter @mapit/e2e run typecheck
```

La suite habitual cubre consola en escritorio/tablet, web pública en escritorio/móvil e incorporación de empresas. Este último proyecto depende de los cuatro anteriores. Una dependencia fallida impide ejecutarlo; no equivale a una prueba aprobada.

Los datos reales se crean por prueba. Las reservas del fixture deben usar un horario válido para la zona y el tipo de establecimiento, sin depender de la hora de ejecución. Las aserciones esperan la UI hasta 15 segundos: la respuesta del documento no garantiza que Angular haya montado la pantalla. No hay esperas fijas ni reintentos locales. La concurrencia predeterminada es de dos workers en local y uno en CI.

El recorrido de plantas espera la respuesta real de elementos antes de abrir la biblioteca, tanto al entrar como al recargar. El botón puede existir durante la inicialización; pulsarlo antes de terminar la carga no garantiza que cambie de panel.

## Ensayos que requieren aislamiento

Estas pruebas siguen vigentes y se conservan. La configuración habitual no las descubre, porque cambian flags compartidas o necesitan una base temporal específica:

```powershell
pnpm --filter @mapit/e2e exec playwright test --config=playwright.my-account.config.ts
pnpm --filter @mapit/e2e exec playwright test --config=playwright.notifications.config.ts
```

- Mi cuenta ejecuta perfiles ADMIN/STAFF/SUPER_ADMIN, escritorio/móvil y login, con un worker. Guarda y restaura la flag.
- Notificaciones exige `MAP286_QA_CONTAINER=mapit-map286-final-pg` y `MAP286_QA_DATABASE=map286_qa`, un backend conectado a esa base temporal migrada y `UNLEASH_ADMIN_TOKEN`. El fixture rechaza cualquier otra base. Desactivar HMR/live reload en los servidores de este ensayo para que la prueba de reconexión no provoque una recarga del dev server.
- Configuración de plataforma se ejecuta una sola vez en `console`: su flag es compartida entre viewports.
- Los ensayos de pagos tienen sus propias configuraciones: `playwright.payments.config.ts` usa simulación frontend; `playwright.payment-live.config.ts` usa el proveedor de pagos de desarrollo. No forman parte de `pnpm e2e`.

## Limpieza de pruebas

Se consolidaron los tres casos del dashboard en un solo recorrido de navegación y paneles. Se retiraron la comparación de un RGB fijo y las comprobaciones de clases decorativas; los KPIs y paneles siguen comprobándose por rol o test id. La segunda carga de humo del login se eliminó: sus errores de consola se comprueban durante la primera carga. Las capturas del dashboard se guardan por test/proyecto para evitar sobrescrituras paralelas.
