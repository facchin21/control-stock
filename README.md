# Taller — control de stock

Inventario personal de componentes electrónicos (ESP32, Arduino y el banco de trabajo). Un solo usuario, en español (es-AR).

Este primer paso deja la base, el login y el alta, baja y modificación de componentes. Las tablas de ubicaciones, proyectos, asignaciones y movimientos ya existen para los pasos siguientes.

## Stack

- Next.js (App Router) y TypeScript
- Tailwind CSS
- Postgres, con Drizzle ORM y migraciones en `drizzle/`
- Sesión en una cookie firmada (sin tabla de usuarios y sin registro)

La base se conecta con `DATABASE_URL`. Sirve una URL de Neon, de Supabase o de un Postgres local. La app usa el driver `postgres` con prepared statements desactivados, así el pooler de Neon o Supabase (puerto 6543) también funciona.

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
| `DATABASE_URL` | sí | Conexión Postgres. Ejemplo local: `postgresql://usuario:clave@localhost:5432/control_stock` |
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
- cada texto de `proyecto` se crea como proyecto. Si dice «(posible)», el proyecto queda en `idea`
- la relación componente–proyecto se guarda en `asignaciones` (todavía no se edita en la pantalla)

Si ya hay componentes o proyectos, la semilla no pisa nada. Para reemplazar componentes, proyectos, asignaciones y movimientos:

```bash
npx tsx scripts/seed.ts --force
```

`--force` borra también el historial de movimientos. No borra ubicaciones.

## Desarrollo

```bash
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000). Sin sesión, la app manda al login. Después entra a Componentes.

```bash
npm test
npm run lint
npm run build
```

## Deploy en Vercel

1. Creá un proyecto de Vercel con este repositorio.
2. Creá la base en Neon o Supabase y copiá la connection string.
3. En Vercel, cargá `DATABASE_URL`, `AUTH_USERNAME`, `AUTH_PASSWORD` y `AUTH_SECRET`. `AUTH_DISPLAY_NAME` es opcional.
4. Desde tu máquina, con la URL de producción:

```bash
DATABASE_URL="postgresql://..." npm run db:migrate
DATABASE_URL="postgresql://..." npm run db:seed
```

El build de Vercel no corre las migraciones. Hay que aplicarlas a mano cada vez que cambie `drizzle/`.
5. Hacé el deploy. El sitio tiene que servirse por HTTPS para que la cookie `Secure` viaje.

La app no se indexa (`robots: noindex`). Igual conviene no publicar la URL.

## Modelo

| Tabla | Uso ahora | Más adelante |
| --- | --- | --- |
| `componentes` | ABM. Estado `en_stock`, `pendiente` o `descartado` | alertas de stock mínimo |
| `ubicaciones` | solo tabla (`caja` o `cajon`, con padre opcional) | lugar físico |
| `proyectos` | se siembran, sin pantalla | proyectos |
| `asignaciones` | se siembran, se muestran solo lectura | asignar componentes |
| `movimientos` | solo tabla (`entrada`, `salida`, `ajuste`) | historial |

Borrar un componente borra sus asignaciones. Si tiene movimientos, el borrado se rechaza para no perder el historial.

## Próximos pasos (fuera de este PR)

Movimientos con historial, alertas de stock mínimo, asignar componentes a proyectos, importar compras de Mercado Libre y ubicación física.
