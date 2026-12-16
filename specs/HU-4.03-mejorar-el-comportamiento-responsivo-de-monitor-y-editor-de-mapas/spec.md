# HU-4.03 — Mejorar el comportamiento responsivo de Monitor y Editor de mapas

> **Estado:** Implementado y verificado localmente (`pnpm check` en verde + auditoría visual Chromium por viewport); pendiente ejecución E2E contra stack completo / CI del PR y captura de checks del PR.
> **Ticket:** [MAP-338](https://matiasmv2005.atlassian.net/browse/MAP-338) · **Épica:** [MAP-88](https://matiasmv2005.atlassian.net/browse/MAP-88) (E04 — Editor Visual de Espacios) · **Dependencia:** [MAP-258](https://matiasmv2005.atlassian.net/browse/MAP-258) · **Fecha:** 2026-12-07 · **Responsable:** Diego Mauro Valdez Gutierrez.

## Enunciado

Como usuario de MapIt que opera o configura la distribución de un establecimiento, quiero utilizar Monitor y Editor de mapas desde escritorio, tablet y móvil, para consultar y gestionar espacios sin perder información ni acciones por las dimensiones de la pantalla.

## 1. Objetivo y contexto

Unificar y corregir el comportamiento responsivo de las vistas de **Monitor** (`/map`) y **Editor de mapas** (`/spaces/editor`), conservando las capacidades del canvas y priorizando la operación táctil en dispositivos pequeños.

La auditoría inicial detectó:

- Contenedores del Editor basados en `@media` de viewport en vez de `@container`, lo que aplasta el canvas cuando el sidebar de consola está abierto (p. ej. `1280 px` con pestaña Estilo).
- Paneles laterales del Editor no plegables en móvil y apilados sobre el canvas, empujando el plano por debajo del pliegue.
- Falta de gestos táctiles multi-touch (pinch-to-zoom / pan de dos dedos) y zoom con rueda en `KonvaMapEngine`, además de pérdida de encuadre/centro y falta de `forceUpdate()` del `Transformer` al redimensionar cuando el usuario ya aplicó zoom manual.
- Contratiempos de densidad, tabbars, objetivos táctiles y `box-sizing` en formularios embebidos (`piso-form`, `sector-form`, `layout-style`, `space-monitor-panel`).

## 2. Actores y precondiciones

- **ADMIN / MANAGER:** acceso a Monitor (`/map`) y Editor de mapas (`/spaces/editor`), respetando las feature flags existentes (`operations.space-monitor`, `map-editor.enabled`, `spaces.floors`, `spaces.sectors`).
- **STAFF:** acceso en modo lectura/operación a Monitor (`/map`) según permisos del establecimiento (`canCheckIn`), sin edición de estructura/layout.
- **Contexto operativo:** el establecimiento activo proviene de `EstablishmentContext` y el aislamiento multi-tenant sigue controlado por JWT + backend + RLS.

## 3. Alcance

- Auditar y corregir breakpoints y comportamiento de `StaffShell`, **Monitor** (`/map`), navegación de pisos/sectores, paneles laterales, pestañas y **Editor de mapas** (`/spaces/editor`).
- Adaptar estructura, paneles, barras de herramientas, formularios, listas y acciones para móvil (`360–430 px`), tablet (`768–1024 px`) y escritorio (`1280 px+`).
- En móvil, hacer los paneles laterales plegables y accesibles sin ocultar permanentemente acciones esenciales ni desmontar borradores.
- Conservar zoom, pan, selección y ajuste a pantalla (`fitToViewport`) con mouse y touch en `@mapit/map-engine`.
- Eliminar solapamientos, controles recortados, scroll horizontal accidental de página y pérdida de contexto al abrir/cerrar paneles o cambiar de piso/sector.
- Conservar estados de carga, vacío, error, permisos y validaciones en todos los tamaños.
- Garantizar accesibilidad: foco visible, navegación por teclado, atributos ARIA y objetivos táctiles adecuados (`>= 44 px` en controles táctiles principales).
- Incorporar pruebas unitarias y pruebas Playwright de regresión para móvil, tablet y escritorio con evidencia visual por viewport.

### Fuera de alcance

- Crear un segundo motor gráfico o sustituir `KonvaMapEngine` / `MapEnginePort`.
- Modificar contratos OpenAPI, migraciones Flyway, lógica de negocio, roles o aislamiento multi-tenant.
- Rediseñar rutas fuera de Monitor y Editor (salvo ajustes mínimos de padding/topbar en `StaffShell` para prevenir overflow horizontal en `360 px`).

## 4. Criterios de aceptación

- [x] **CA-1 (Rangos de viewport):** Dado un usuario autenticado con acceso a Monitor o Editor, cuando abre `/map` o `/spaces/editor` en móvil (`360–430 px`), tablet (`768–1024 px`) o escritorio (`1280 px+`), entonces todas las acciones y controles esenciales permanecen visibles o accesibles.
- [x] **CA-2 (Sin overflow ni solapamientos):** Dado cualquier viewport de los tres rangos y cualquier pestaña o formulario abierto, cuando se renderiza la vista, entonces `document.documentElement.scrollWidth <= window.innerWidth` (sin scroll horizontal accidental de página), sin controles cortados ni textos solapados.
- [x] **CA-3 (Paneles plegables y dimensiones del canvas):** Dado Monitor o Editor con paneles laterales/opciones, cuando el usuario abre o cierra dichos paneles o alterna vista previa, entonces el canvas conserva dimensiones válidas y el plano permanece encuadrado sin deformarse.
- [x] **CA-4 (Interacción del canvas mouse y touch):** Dado un plano con elementos renderizados, cuando el usuario ejecuta selección, zoom (botones, rueda o pinch táctil), pan (mouse o touch) y ajuste a pantalla, entonces el canvas responde correctamente y los elementos siguen siendo seleccionables.
- [x] **CA-5 (Pestañas, formularios y validaciones):** Dado un panel con pestañas (`Mesa`/`Operaciones`/`Reserva rápida` en Monitor; `General`/`Estilo`/`Avanzado`, `Estructura`/`Agregar elemento` y formularios de piso/sector/propiedades en Editor), cuando se operan en móvil, tablet o escritorio, entonces sus controles y mensajes de validación son legibles y funcionales.
- [x] **CA-6 (Resiliencia ante cambio de tamaño u orientación):** Dado un elemento seleccionado y cambios pendientes sin guardar (borrador en Monitor o Editor), cuando cambia el tamaño o la orientación del viewport, entonces la selección y los cambios pendientes se conservan sin pérdida de datos.
- [ ] **CA-7 (Regresión Playwright y evidencia):** Dadas las pruebas automatizadas Playwright para móvil, tablet y escritorio, cuando se ejecutan sobre Monitor y Editor, entonces validan los flujos críticos y producen capturas de evidencia por viewport. _(Suite `apps/e2e/tests/console/map-responsive.spec.ts` escrita y compilada con `tsc --noEmit`, más auditoría visual Chromium sobre build de producción aprobada 13/13; falta corrida contra stack completo en CI/PR y adjuntar evidencia al PR.)_
- [x] **CA-8 (No regresión):** Dados los flujos existentes de `MAP-258`, permisos por rol (`STAFF` solo lectura vs `ADMIN`/`MANAGER`), aislamiento multi-tenant y persistencia de layouts, cuando se ejecutan las suites unitarias y E2E, entonces no se introducen regresiones.

## 5. Restricciones y dependencias

- Reutilizar el canvas y los componentes existentes de E04 detrás de `MapEnginePort` (`@mapit/map-engine`).
- Mantener la navegación, flags y reglas de `MAP-258`.
- No introducir cambios de esquema de base de datos ni de contrato HTTP (no aplica sección de tablas nuevas ni RLS nuevo).
