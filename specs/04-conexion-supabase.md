# SPEC 04 — Conexión con Supabase

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-14
> **Objetivo:** Conectar la aplicación de Next.js con el proyecto de Supabase mediante un cliente de navegador y otro de servidor, y exponer `/api/health` para comprobar la conexión.

---

## Por qué existe esta spec

El repo ya tiene el MCP de Supabase en `.mcp.json` y `SUPABASE_DB_PASSWORD` en el entorno. El MCP solo sirve para desarrollar: la aplicación todavía no puede hablar con Supabase. La base de datos está vacía, sin tablas ni migraciones.

Esta spec construye solo los cimientos. Autenticación, tablas, Edge Functions y Realtime llegan después, cada una en su spec, y usarán los clientes que se crean aquí.

---

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, documentadas en `.env.example`.
- `lib/supabase/env.ts`: lee y valida las dos variables.
- `lib/supabase/client.ts`: cliente para componentes cliente.
- `lib/supabase/server.ts`: cliente para Server Components, Server Actions y Route Handlers, con las cookies de la petición.
- `app/api/health/route.ts`: `GET` que comprueba la conexión desde el servidor y responde 200 o 503.

**Fuera de alcance (para specs futuras):**

- Autenticación, pantalla `/login`, perfiles y `proxy.ts` para refrescar la sesión.
- Tablas, migraciones, RLS y tipos generados de la base de datos.
- Catálogo y puntuaciones en Supabase. `lib/data.ts` y `lib/session.ts` no cambian.
- Edge Functions y Realtime.
- Pantalla de error arcade para fallos de datos. Ninguna pantalla lee de Supabase todavía.
- Clave secreta de Supabase (`sb_secret_…`) y cliente con permisos de administrador.
- Stack local con la CLI de Supabase y Docker.

---

## Modelo de datos

Esta spec no crea tablas ni datos persistentes. Solo introduce configuración y el contrato de `/api/health`.

```ts
// lib/supabase/env.ts
export interface SupabaseEnv {
  url: string;            // NEXT_PUBLIC_SUPABASE_URL
  publishableKey: string; // NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
}

/** Lanza un Error que nombra la variable que falta. */
export function getSupabaseEnv(): SupabaseEnv;
```

```ts
// lib/supabase/client.ts
export function createClient(): SupabaseClient;

// lib/supabase/server.ts (import "server-only")
export async function createClient(): Promise<SupabaseClient>;
```

```ts
// app/api/health/route.ts
type HealthResponse =
  | { status: "ok" }     // HTTP 200
  | { status: "error" }; // HTTP 503
```

Variables de entorno:

| Variable | Obligatoria | Valor |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | `sb_publishable_…` |
| `SUPABASE_DB_PASSWORD` | No la usa la app | Ya existe. Nunca lleva el prefijo `NEXT_PUBLIC_`. |

Convenciones:

- Las variables se leen dentro de `getSupabaseEnv()`, no al importar el módulo. Así `npm run build` funciona sin ellas.
- Cada variable se lee con su nombre literal (`process.env.NEXT_PUBLIC_SUPABASE_URL`). Next no incluye en el bundle los accesos dinámicos como `process.env[nombre]`.
- El cliente de servidor se crea en cada petición. Nunca se guarda en una variable global.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/01-app/` las guías de Route Handlers, `connection()`, `cookies()` y variables de entorno, como indica AGENTS.md.

1. **Dependencias.** `npm install @supabase/supabase-js @supabase/ssr`. Verificación: `npm run build` pasa.
2. **Variables.** Agregar las dos variables a la sección `# Supabase` de `.env.example`, sin valores reales y con un comentario que indique dónde encontrarlas. Aclarar ahí que `SUPABASE_DB_PASSWORD` no la usa la app. Rellenar `.env.local` con los valores del proyecto, sin tocar las variables existentes. Verificación: `git status` muestra `.env.example` y no muestra `.env.local`.
3. **Validación del entorno.** Crear `lib/supabase/env.ts` con `getSupabaseEnv()`. Verificación: `npm run build` pasa.
4. **Cliente de navegador.** Crear `lib/supabase/client.ts` con `createBrowserClient` de `@supabase/ssr`. Verificación: `npm run build` pasa.
5. **Cliente de servidor.** Crear `lib/supabase/server.ts` con `import "server-only"`, `createServerClient` y `await cookies()`. Implementa `getAll` y `setAll`. `setAll` ignora el error que se produce al escribir cookies desde un Server Component. Verificación: `npm run build` pasa.
6. **Ruta de salud.** Crear `app/api/health/route.ts`:
   - Llamar primero a `await connection()`, fuera de cualquier `try/catch`, para que nunca se prerenderice.
   - Pedir `GET {url}/auth/v1/health` con la cabecera `apikey` y un límite de 5 segundos (`AbortSignal.timeout(5000)`).
   - Responder 200 `{ "status": "ok" }` si Supabase devuelve un 2xx.
   - Responder 503 `{ "status": "error" }` en cualquier otro caso: variable ausente, clave inválida, fallo de red o tiempo agotado. Registrar la causa con `console.error`, sin incluir la clave.
   - Enviar `Cache-Control: no-store` en ambas respuestas.
   - Verificación: `curl -i http://localhost:3000/api/health` devuelve 200.
7. **Prueba de los clientes.** Comprobar cada cliente con código temporal que consulte una tabla inexistente: `from("_health").select()`. El error `PGRST205` confirma que el cliente llegó a la base de datos y que la clave es válida. Borrar el código temporal. Verificación: `git status` solo muestra los archivos de esta spec.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `npm run build` también termina sin errores cuando faltan las dos variables de Supabase.
- [ ] Con las variables correctas, `GET /api/health` responde 200 con `{"status":"ok"}`.
- [ ] Con una clave inválida, `GET /api/health` responde 503 con `{"status":"error"}`.
- [ ] Sin `NEXT_PUBLIC_SUPABASE_URL`, `GET /api/health` responde 503 y el log del servidor nombra esa variable.
- [ ] Con una URL que no responde, `GET /api/health` responde 503 en menos de 6 segundos.
- [ ] Ninguna respuesta de error incluye la URL, la clave ni el mensaje original de Supabase.
- [ ] `/api/health` envía `Cache-Control: no-store` y `npm run build` no la lista como ruta estática.
- [ ] Una consulta temporal a `_health` desde un componente cliente devuelve `PGRST205`.
- [ ] La misma consulta desde un Server Component dentro de `<Suspense>` devuelve `PGRST205`.
- [ ] Importar `lib/supabase/server.ts` desde un componente cliente hace fallar el build.
- [ ] El código temporal de las pruebas no queda en el repo.
- [ ] `.env.example` incluye las dos variables sin valores reales, y `.env.local` no está versionado.
- [ ] El valor de `SUPABASE_DB_PASSWORD` no aparece en `.next/static`.
- [ ] `/`, `/games`, `/juegos/caida` y `/about` se ven igual que antes y sin errores en consola.

---

## Decisiones

- **Sí:** solo la conexión. El usuario consideró incluir autenticación y la descartó por ahora.
- **Sí:** `@supabase/ssr` con clientes de navegador y servidor. El de navegador servirá para Realtime; el de servidor, para la autenticación basada en cookies.
- **No:** solo cliente de servidor. Habría que volver a esta base al llegar Realtime.
- **No:** `proxy.ts`. Se ejecutaría en cada petición sin sesiones que refrescar. Llega con la spec de autenticación.
- **Sí:** clave publicable (`sb_publishable_…`). Es la que Supabase recomienda para aplicaciones nuevas y se puede rotar por separado.
- **No:** clave `anon` heredada ni clave secreta. Nada de esta spec necesita saltarse RLS.
- **Sí:** `/api/health` como comprobación. Prueba la conexión dentro de Next y sirve también para verificar un despliegue.
- **No:** página de estado arcade ni script de npm. La primera pide trabajo visual sin uso para el jugador; el segundo no prueba la conexión dentro de Next.
- **Sí:** consultar `/auth/v1/health`. Funciona sin tablas. Se comprobó contra el proyecto: 200 con la clave correcta y 401 con una inválida.
- **No:** consultar `/rest/v1/`. Exige una clave secreta y devuelve 401 con la publicable.
- **Sí:** base de datos vacía. No se crean tablas de prueba que haya que borrar.
- **No:** tipos generados. Sin tablas no aportan nada; llegan con la primera migración.

Acuerdos para specs futuras, ya respondidos por el usuario:

- **Migraciones:** SQL versionado en `supabase/migrations/` y aplicado al proyecto remoto con el MCP.
- **Fallos en pantallas con datos:** error con estilo arcade y botón «REINTENTAR», sin datos locales de respaldo.
- **Autenticación:** registro sin confirmar el correo, botones GOOGLE y GITHUB visibles pero deshabilitados, y recuperación de contraseña en otra spec. Queda pendiente decidir si se entra con correo o con usuario.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Sin variables, la ruta podría fallar antes de acceder a la red y quedar prerenderizada con un 503 fijo. | `await connection()` va primero y fuera del `try/catch`. Hay un criterio que revisa la salida del build. |
| Las variables `NEXT_PUBLIC_` quedan fijadas en el bundle al compilar. | Configurarlas en el entorno de despliegue antes de `npm run build`. Cambiarlas exige recompilar. |
| La clave publicable es visible en el navegador. | Es pública por diseño. La protección de los datos será RLS, obligatoria en cada tabla futura. |
| `/api/health` es pública y cada visita genera una petición a Supabase. | Solo responde `ok` o `error`. El rate limit queda fuera, igual que en la `SPEC 03`. |
| `/auth/v1/health` confirma la URL, la clave y el servicio de Auth, pero no Postgres. | Las consultas temporales del paso 7 sí pasan por la API de datos. Cuando haya tablas, se podrá ampliar la ruta. |
| `cookies()` fuera de `<Suspense>` rompe el build con `cacheComponents: true`. | Ninguna página usa aún el cliente de servidor. Las specs futuras deben usarlo dentro de `<Suspense>`. |

---

## Qué **no** entra en esta spec

- Autenticación, `/login`, perfiles y `proxy.ts`.
- Tablas, migraciones, RLS y tipos generados.
- Catálogo y puntuaciones en Supabase.
- Edge Functions y Realtime.
- Pantalla de error arcade.
- Stack local de Supabase.

Cada uno de estos, si llega, va en su propia spec.
