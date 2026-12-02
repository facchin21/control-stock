# Taller — control de stock

Inventario personal de componentes electrónicos (ESP32, Arduino y el banco de trabajo). Un solo usuario, en español (es-AR).

Este primer paso deja la base, el login y el alta, baja y modificación de componentes. Las tablas de ubicaciones, proyectos, asignaciones y movimientos ya existen para los pasos siguientes.

## Stack

- Next.js (App Router) y TypeScript
- Tailwind CSS
- Postgres, con Drizzle ORM, el driver `pg` y migraciones en `drizzle/`
- Sesión en una cookie firmada (sin tabla de usuarios y sin registro)

La base se conecta con `DATABASE_URL`. En Neon esa URL tiene que ser la pooled (el host incluye `-pooler`). La app abre una sola conexión por instancia, la reutiliza entre pedidos y la cierra a los pocos segundos para que el compute del plan gratis pueda suspenderse. Las migraciones y la semilla usan `DATABASE_URL_UNPOOLED` si está definida: el pooler no mantiene el lock que usa drizzle-kit. En local, una URL normal de Postgres alcanza para las dos.

## Requisitos

- Node.js 20 o más nuevo
- Una base Postgres 14 o más nueva

## Configuración

```bash
npm install
cp .env.example .env.local
```

Completá `.env.local`:

| Variable | Obligatoria | Para qué |
| --- | --- | --- |
| `DATABASE_URL` | sí | Conexión de la app. En Neon, la URL pooled. Ejemplo local: `postgresql://usuario:clave@localhost:5432/control_stock` |
| `DATABASE_URL_UNPOOLED` | no | URL directa, sin `-pooler`. La usan `db:migrate` y `db:seed`. Si falta, usan `DATABASE_URL` |
| `AUTH_USERNAME` | sí | Usuario del login |
| `AUTH_PASSWORD` | sí | Contraseña del login |
| `AUTH_SECRET` | sí | Firma la cookie. Mínimo 32 caracteres. Generala con `openssl rand -base64 32` |
| `AUTH_DISPLAY_NAME` | no | Nombre en la barra. Si falta, se muestra Fermín |

La cookie dura 14 días, es `HttpOnly` y, en producción, `Secure`.

## Base de datos

```bash
npm run db:migrate
npm run db:seed
```

`db:setup` corre las dos cosas.

La semilla lee `data/inventario.json` (carrito de Mercado Libre del 1 dic 2026, compra no realizada):

- `en carrito` se guarda como `pendiente`
- `descartado` se guarda como `descartado`
- `cantidad` es la cantidad del carrito; el stock mínimo queda en 0
- no crea proyectos ni asignaciones: los componentes quedan sin proyecto. Troko todavía no existe porque las piezas no llegaron

Si ya hay componentes, la semilla no pisa nada. Para volver a cargar y vaciar proyectos, asignaciones y movimientos:

```bash
npx tsx scripts/seed.ts --force
```

`--force` borra también el historial de movimientos. No borra ubicaciones.

## Desarrollo

```bash
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000). Sin sesión, la app manda al login. Después entra a Componentes. El listado pide de a 50; con la semilla del carrito entra todo en la primera página.

```bash
npm test
npm run lint
npm run build
```

## Deploy en Vercel

El proyecto `control-stock` está en Vercel (plan Hobby). Un push o un merge, en `main` o en una rama de PR, no despliega solo. `vercel.json` tiene `git.deploymentEnabled` en `false`: Vercel lee esa opción en el commit y no crea el deployment. Siguen funcionando la CLI, un deploy creado a mano en el dashboard y un deploy hook.

No hay GitHub Actions. `npm test`, `npm run lint` y `npm run build` se corren en local. Si más adelante se agrega CI, que haga solo eso y que no llame a `vercel deploy`.

El sitio que ya está publicado no cambia hasta que alguien despliega a mano. El build de Vercel no corre migraciones.

Si el merge que agrega `vercel.json` igual dispara un build, cancelalo. En algunos proyectos Vercel sigue la configuración del último deployment y el silencio arranca en el push siguiente.

### Orden

Primero la base, después el deploy. Si el código nuevo espera una columna que todavía no existe, al revés se rompe.

1. En Vercel, `DATABASE_URL` es la URL pooled de Neon (host con `-pooler`). También tienen que estar `AUTH_USERNAME`, `AUTH_PASSWORD` y `AUTH_SECRET`. `AUTH_DISPLAY_NAME` es opcional. `DATABASE_URL_UNPOOLED` no va en Vercel: solo se usa en tu máquina.
2. Desde tu máquina, con la URL directa:

```bash
npm i -g vercel
vercel login
vercel link

DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:migrate
```

La semilla, una sola vez (no pisa componentes si ya hay):

```bash
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:seed
```

3. Publicá:

```bash
vercel --prod
```

El sitio tiene que servirse por HTTPS para que la cookie `Secure` viaje.

### Otras formas de publicar

- Dashboard: en el proyecto, Create Deployment y elegí la rama `main`. Redeploy vuelve a publicar un deployment que ya existe; no toma commits nuevos.
- Deploy hook: en Project Settings → Git → Deploy Hooks, creá uno para `main` y hacé `POST` a esa URL cuando quieras publicar. No guardes la URL en el repo.

### Región

Las funciones corren en `iad1` (Washington, D.C.), la región de Vercel que corresponde a `aws-us-east-1`. Si la base de Neon se crea en otra región, cambiá `regions` en `vercel.json` por la equivalente antes de desplegar. En Hobby se puede usar una sola región.

La app no se indexa (`robots: noindex`). Igual conviene no publicar la URL.

## Modelo

| Tabla | Uso ahora | Más adelante |
| --- | --- | --- |
| `componentes` | ABM. Estado `en_stock`, `pendiente` o `descartado` | alertas de stock mínimo |
| `ubicaciones` | solo tabla (`caja` o `cajon`, con padre opcional) | lugar físico |
| `proyectos` | solo tabla, la semilla la deja vacía | proyectos |
| `asignaciones` | solo tabla, la semilla no asigna componentes | asignar componentes |
| `movimientos` | solo tabla (`entrada`, `salida`, `ajuste`) | historial |

Borrar un componente borra sus asignaciones. Si tiene movimientos, el borrado se rechaza para no perder el historial.

## Próximos pasos (fuera de este PR)

Movimientos con historial, alertas de stock mínimo, asignar componentes a proyectos, importar compras de Mercado Libre y ubicación física.
