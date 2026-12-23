# rms_api — Resumen del build-out (SDD, 9 fases)

Construcción completa de la API de `rms` (Sistema de Gestión Integral para Restaurantes) vía Spec-Driven Development, desde el scaffold hasta el deploy en producción. Estado al cierre: **40 PRs mergeados a `main`, deployados y corriendo en la VPS** — `http://154.53.43.252:4001/api/v1` accesible públicamente.

## Arquitectura

Node.js 20 + TypeScript (`strict: true`) + Express, sin ORM — toda la lógica de negocio vive en funciones PL/pgSQL (`fn_get_*` lecturas, `ps_*` mutaciones) sobre Postgres. Capas: `routes → middlewares (validarJwt/requirePermission/validateDto) → controllers → services (db.helper.query, siempre schema-calificado) → PL/pgSQL`.

Replica el patrón de SMARTPOS_API (mismo autor, misma VPS) pero corrige 2 bugs reales encontrados ahí y no replicados acá:
- `errorHandler` registrado como middleware terminal real (después de rutas y 404), no antes.
- Sin `SET search_path` contra `pg.Pool` (race condition entre conexiones pooleadas) — todas las queries van schema-calificadas.

JWT: identidad (`idUser`/`nickName`/`idRole`) sale del payload decodificado; permisos y estado de cuenta (`o_is_valid`/`o_permissions`) se revalidan en cada request contra `security.fn_get_user_auth_status` (revocación en caliente).

## Fases completadas

| Fase | Módulo | Funciones SQL | PRs |
|---|---|---|---|
| 1/9 | Scaffold (Express/TS, config, helpers, middlewares, auth) | — | #2–#3 |
| 2/9 | security | 52 | #4–#12 (8 PRs) |
| 3/9 | config | 12 | #13 |
| 4/9 | inventory | 90 | #14–#26 (13 PRs) |
| 5/9 | customers | 16 | #27–#28 |
| 6/9 | operation (núcleo RMS: mesas/pedidos/cocina/delivery) | 41 | #29–#33 |
| 7/9 | cash_registers | 27 | #34–#36 |
| 8/9 | sales | 11 | #37–#38 |
| 9/9 | deploy/CI (`.github/workflows/deploy.yml`) | — | #39 |
| — | docs (este resumen) | — | #40 |

Total: **251 funciones PL/pgSQL** expuestas como REST (menos un puñado de helpers internos sin ruta por diseño: `fn_get_user_auth_status`, `ps_log_audit`, `fn_generate_document_number`, `fn_generate_invoice_number`, `fn_get_active_fiscal_authorization`).

Cadena completa (lineal, apilada): `main ← scaffold ← security ← config ← inventory ← customers ← operation ← cash_registers ← sales ← deploy-ci ← docs`. Cada módulo grande se partió en PRs por subsección (ej. inventory en 13, siguiendo límite de ~400 líneas/PR) para mantener review manejable.

**Las 40 PRs están mergeadas a `main`** (único detalle cosmético: PR#2 quedó como `closed` no `merged` en el historial de GitHub — al borrar la rama base de PR#1 con `--delete-branch`, GitHub cerró PR#2 en vez de re-apuntarlo; su código quedó incluido igual al re-apuntar y mergear PR#3, que ya lo contenía por ser rama lineal descendiente).

## Resultado final

- **1325 tests** (vitest) pasando de verdad, `tsc --noEmit` limpio en toda la cadena.
- Cada PR verificado con comandos reales corridos por el orquestador (no solo confiando en el reporte del sub-agente que lo aplicó) — un PR de la fase inventory llegó con reporte truncado por corte de sesión y se re-verificó todo manualmente antes de commitear.
- Primer login/JWT real del proyecto (antes no existía ningún endpoint de auth).
- Primer upload de archivos real (logo de empresa, luego imágenes de producto) — `multer.memoryStorage()` + `sharp` re-encode + filename nunca derivado del cliente + allowlist de mimetype, reusable para futuros módulos.
- Convención de identidad consolidada: "quién ejecuta la acción ahora" (`created_by`, `cancelled_by`, `closed_by`, etc.) sale de `req.auth.idUser`; "quién autorizó" es un campo de body separado, opcional o requerido según lo que realmente valide cada función SQL — verificado función por función, nunca asumido por el nombre del parámetro.

## Infra de deploy (fase 9/9)

VPS Contabo `154.53.43.252`, compartida con SmartPOS Cloud — con identidad propia para no pisarla:

| | rms_api | SmartPOS Cloud (ya existía) |
|---|---|---|
| Puerto | `4001` | `4000` |
| pm2 process | `rms-api` | `smartpos-api` |
| Directorio VPS | `/home/deploy/apps/rms-api` | `/home/deploy/apps/api` |
| SSH deploy key | `gha_deploy_rms` (propia) | `gha_deploy` |

Ejecutado con confirmación explícita del usuario en cada paso sensible (generación de SSH key, `authorized_keys`, creación de rol de BD, escritura de secretos):
- Key `gha_deploy_rms` generada y agregada a `authorized_keys` de `deploy` (sin tocar la de SmartPOS).
- Secrets `DEPLOY_SSH_KEY`/`DEPLOY_HOST`/`DEPLOY_USER` configurados en el repo de GitHub.
- Rol `rms_app` creado en Postgres (ninguna función es `SECURITY DEFINER`, así que necesita permisos directos de tabla, no solo `EXECUTE`): `GRANT USAGE` + `SELECT/INSERT/UPDATE/DELETE` en tablas + `EXECUTE` en funciones de los 8 schemas, más `ALTER DEFAULT PRIVILEGES` para que objetos futuros también queden accesibles.
- `/home/deploy/apps/rms-api/.env` escrito con credenciales reales, conexión probada de punta a punta (`psql` + llamada real a una función).
- Puerto `4001/tcp` abierto en `ufw` (IPv4+IPv6, mismo criterio que `3000`/`4000` de SmartPOS: abierto a cualquiera, no restringido como Postgres).

El `CLAUDE.md` del proyecto tenía toda la sección de comandos/Plan A/Plan B/base de datos copiada literal de SmartPOS Cloud sin adaptar (puerto, nombre de proceso, directorio, nombre de rol, lista de schemas) — corregido durante esta fase; seguirlo tal cual antes de la corrección hubiera pisado la otra app en la misma VPS.

## Estado en producción (verificado)

- Las 40 PRs mergeadas a `main` (ver nota sobre PR#2 arriba).
- 2 corridas reales de `Deploy API` en GitHub Actions, ambas `success` (la del merge de PR#39, que agregó el workflow, y la de PR#40 — redundante pero inocua, mismo código).
- `pm2 list` en la VPS: `rms-api` **online, 0 restarts**, sin pisar `smartpos-api` (que sigue online con su propio historial de restarts, sin tocar).
- `curl http://154.53.43.252:4001/api/v1/health` → `200`, tanto desde dentro de la VPS como desde afuera.

## Pendiente

- `rms_api/env.example.txt` sigue sin renombrar a `.env.example` en el repo (bloqueo de permisos de sandbox sobre archivos `.env*` durante esta sesión, requiere acción manual del usuario) — el `.env` real en la VPS sí está completo y funcionando.
- `database/*.sql` sigue sin commitear a git (fuera de alcance de las fases de código).
- Seed de `security.permissions` — hoy no hay datos, por eso `requirePermission` no se usa en ningún módulo (decisión explícita, documentada módulo por módulo, revisar cuando se decida poblar el catálogo de permisos).
