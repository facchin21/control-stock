# Taller de Fermín — control de stock

Inventario personal de componentes electrónicos (ESP32, Arduino y el banco de trabajo). Un solo usuario, en español (es-AR).

Incluye el login, el alta, baja y modificación de componentes, los movimientos de stock, los proyectos que consumen ese stock, sugerencias de proyectos a partir del inventario y los almacenes físicos (tuppers, cajas y cajones). La tabla vieja `ubicaciones` queda sin uso en la interfaz.

## Stack

- Next.js (App Router) y TypeScript
- Tailwind CSS
- Postgres, con Drizzle ORM, el driver `pg` y migraciones en `drizzle/`
- Sesión en una cookie firmada (sin tabla de usuarios y sin registro)
- Toasts con [sonner](https://sonner.emilkowal.ski/), abajo a la derecha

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
| `OPENAI_API_KEY` | no | Clave de OpenAI, solo en el servidor. Si falta, Sugerencias avisa y no llama. No uses `NEXT_PUBLIC_` |
| `OPENAI_MODEL` | no | Modelo de las sugerencias. Si falta, se usa `gpt-4o-mini` |
| `OPENAI_BASE_URL` | no | Endpoint compatible con la API de chat. Si falta, se usa la oficial |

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
- si la publicación de Mercado Libre responde, guarda la foto en `imagen_url`. Si no, el componente queda sin foto

## Fotos

Cada componente puede tener una foto (`imagen_url`, nullable). En el alta y en la edición se pega una URL de imagen y se ve la vista previa. Si pegás una publicación de Mercado Libre, el servidor intenta la foto principal: primero la API pública (`/items`, `/products` o `/user-products`) y, si eso no alcanza, el `og:image` de la ficha. Si la encuentra, un toast dice que la foto está lista y se guarda junto con el componente (el toast de creado o actualizado). Si no puede leerla, un toast de error lo avisa y el mismo texto queda en el campo; no se guarda la publicación como foto. No hay carga de archivos.

La lista muestra una miniatura. La ficha del componente (`/componentes/[id]`) muestra la foto más grande. Sin foto, se ve un recuadro neutro.

Las imágenes no pasan por el optimizador de Vercel (`images.unoptimized` y `unoptimized` en cada `next/image`), para no gastar la cuota del plan Hobby. El navegador las pide directo. Las miniaturas cargan con `loading="lazy"`. Los hosts de Mercado Libre (`http2.mlstatic.com` y `**.mlstatic.com`) quedan en `remotePatterns` por si más adelante se prende el optimizador solo para esos.

### Completar fotos que ya están en la base

La semilla nueva intenta la foto al insertar. Si los componentes ya existían (la semilla no pisa), o si Mercado Libre no respondió en ese momento:

```bash
npm run db:backfill-imagenes
```

Contra Neon, desde tu máquina, con la URL directa:

```bash
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:backfill-imagenes
```

Solo llena `imagen_url` vacía, y solo en componentes que vienen de `data/inventario.json` y tienen publicación de Mercado Libre. Si ya hay una foto, no la pisa. Se puede correr de nuevo. No lo corras en Vercel ni en el build: el plan gratis no tiene que salir a buscar fotos en cada deploy.

Si falta la columna, el script avisa que primero hay que migrar.

Si ya hay componentes, la semilla no pisa nada. Para volver a cargar y vaciar proyectos, asignaciones, movimientos y las sugerencias guardadas:

```bash
npx tsx scripts/seed.ts --force
```

`--force` borra también el historial de movimientos y las cantidades guardadas en compartimentos. No borra los almacenes ni la tabla vieja `ubicaciones`.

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

1. En Vercel, `DATABASE_URL` es la URL pooled de Neon (host con `-pooler`). También tienen que estar `AUTH_USERNAME`, `AUTH_PASSWORD` y `AUTH_SECRET`. `AUTH_DISPLAY_NAME` es opcional. Para Sugerencias, `OPENAI_API_KEY` (y, si querés otro modelo, `OPENAI_MODEL`) van en el mismo entorno: el servidor las lee y el navegador no las ve. Sin la clave, la página avisa y no llama. `DATABASE_URL_UNPOOLED` no va en Vercel: solo se usa en tu máquina.
2. Desde tu máquina, con la URL directa. Primero la migración (agrega columnas; sin esto el sitio nuevo se rompe). Después, si ya habías sembrado, el backfill de fotos. La semilla, solo la primera vez:

```bash
npm i -g vercel
vercel login
vercel link

DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:migrate
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:backfill-imagenes
```

La semilla, una sola vez (no pisa componentes si ya hay). También intenta guardar la foto:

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

## Movimientos

Un movimiento cambia el stock y deja el antes, el después, la cantidad del cambio, una nota opcional y la fecha. Se registra desde la ficha del componente. En el listado, + y − mueven una unidad.

| En la app | En la base | Qué hace |
| --- | --- | --- |
| Ingreso | `entrada` | Compra o llegada. Suma la cantidad. |
| Egreso | `salida` | Uso o consumo. Resta la cantidad. |
| Ajuste | `ajuste` | Corrección de conteo. Se puede fijar la cantidad final o sumar y restar. |

La cantidad guardada es siempre un entero positivo: es el tamaño del cambio. `cantidad_anterior` y `cantidad_posterior` son el stock antes y después. La fecha es `created_at`. Si no elegís un día, se usa el momento del registro. Si elegís un día, queda a las 12:00 de Argentina (UTC−3, sin horario de verano).

El stock no puede quedar negativo. Se valida en el servidor, con el componente bloqueado, y la base lo rechaza otra vez con un check. El update de `componentes` y el insert en `movimientos` van en la misma transacción.

**Estado.** Si el componente está `pendiente` y registrás un ingreso, pasa a `en_stock`. Es la llegada: mientras siga pendiente, ese ingreso es el primero que lo marca en stock. Un egreso o un ajuste no cambian el estado. `en_stock` y `descartado` tampoco cambian por un movimiento. Si lo volvés a marcar pendiente a mano, el próximo ingreso lo pasa otra vez a en stock.

La semilla carga la cantidad del carrito en los pendientes. Esa cantidad ya está en el stock. Un ingreso suma encima. Si lo que llegó es justo esa cantidad, no registres otro ingreso por el mismo número: cambiá el estado a En stock, o usá un ajuste si el conteo es otro.

El alta define el stock inicial y no crea un movimiento. En un componente que ya existe, la cantidad del formulario queda solo lectura: el stock se cambia con un movimiento.

En la ficha se ven los 50 movimientos más nuevos. `/movimientos` lista todos, de a 50, del más nuevo al más viejo, y filtra por tipo, componente, proyecto y rango de fechas (días de Argentina, inclusive). El filtro de proyecto usa el índice `movimientos_proyecto_idx`, que ya estaba.

### Migración

Este paso no agrega una migración. La tabla `movimientos` y el índice `movimientos_componente_fecha_idx` sobre `(componente_id, created_at)` ya están en `drizzle/0000_stock_inicial.sql`.

En una base nueva alcanza:

```bash
npm run db:migrate
```

Si la base de producción ya corrió esa migración, no hace falta correrla de nuevo antes de desplegar este cambio. El build de Vercel no migra solo: si más adelante hay un SQL nuevo, corré `npm run db:migrate` contra la URL directa antes de `vercel --prod`.

## Avisos

Un componente creado, actualizado o eliminado, un movimiento (ingreso, egreso o ajuste, con el stock que quedó), un proyecto, una tanda de sugerencias, un proyecto creado desde una sugerencia y el cierre de sesión aparecen como un toast abajo a la derecha. Los errores de validación y del servidor también: por ejemplo, un egreso sin stock, un armado al que le falta una pieza, o no poder leer la foto de Mercado Libre. El error de cada campo sigue al lado del campo. Si la publicación sí tiene foto, otro toast avisa que quedó lista para guardar.

Si la acción redirige, el resultado viaja en el query `aviso` (un código corto, no texto libre). El toaster lo lee, lo muestra y lo saca de la dirección. No consulta la base.

El toast sigue el modo claro u oscuro del sistema.

## Proyectos

Un proyecto tiene nombre, descripción, estado y notas. El estado es `planificado`, `en_armado` o `terminado` (en la app: Planificado, En armado, Terminado). Lo elegís a mano: armar no lo cambia.

En la página del proyecto se arma el plan. Cada línea es una fila de `asignaciones`: el componente, su foto si tiene, y la cantidad planificada. Agregar, cambiar o quitar una línea no toca el stock. Se puede planear más de lo que hay.

**Armar / Descontar** recorre el faltante de todas las líneas en una sola transacción. Por cada una crea un egreso (`salida`) ligado al proyecto, con la nota `Proyecto X`, y baja el stock. Si a alguna línea no le alcanza, no se escribe ninguna: el toast lo dice y la página marca cuáles faltan. Una línea ya descontada no se vuelve a descontar, aunque el disponible haya quedado en cero.

**Devolver** crea un ingreso (`entrada`) ligado al proyecto, con la nota `Devolución Proyecto X`, y suma esas unidades al stock general. No se puede devolver más de lo descontado. Si el componente sigue `pendiente`, ese ingreso lo pasa a `en_stock`, igual que cualquier otro ingreso.

En cada línea se ve planificado, descontado y faltante. Descontado es la suma de egresos del proyecto menos las devoluciones. Un ajuste no entra en esa cuenta.

La ficha del componente lista los proyectos que lo usan. En el listado, el nombre del proyecto enlaza a su página.

No se puede bajar el plan por debajo de lo descontado, ni quitar una línea, ni borrar el proyecto, mientras haya unidades afuera. Después de devolverlas, el proyecto se puede borrar: los movimientos quedan, con la nota, y `proyecto_id` pasa a nulo.

La semilla no crea proyectos. Troko se carga a mano cuando lleguen las piezas.

### Migración

**Hay que correrla en producción antes de desplegar este cambio.** `0001_imagen_url` (la foto) ya está aplicada. La nueva es `drizzle/0002_proyectos_estado_notas.sql`: agrega `proyectos.notas` y reemplaza el enum `estado_proyecto`.

Los valores viejos (`idea`, `activo`, `pausado`, `terminado`) no se usaban en la app. Si hubiera filas, `activo` pasa a `en_armado` y el resto a `planificado`. El default nuevo es `planificado`.

```bash
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:migrate
```

El build de Vercel no migra solo. Si el código nuevo llega antes que la columna `notas` o el enum, las páginas de proyectos fallan.

## Sugerencias

En `/proyectos/sugerencias`, enlazada desde Proyectos. Pide ideas para armar con lo que hay en el inventario. No se llama a OpenAI al abrir la página: solo al apretar **Sugerir proyectos** o **Regenerar**.

A OpenAI se manda un resumen: nombre, categoría, cantidad disponible y estado. No se manda el precio, el vendedor, la URL ni la clave. Lo descartado no entra. Los pendientes entran solo si marcás **Incluir pendientes**. El texto **Qué tengo ganas de armar** es opcional.

La respuesta son de 3 a 6 ideas, con título, descripción, dificultad, los componentes que ya tenés (atados al id y a una cantidad), lo que faltaría en texto libre y unos pasos cortos. Si el modelo inventa un id, esa línea se tira. La última tanda queda en `sugerencias_generaciones`: al volver a entrar se muestra esa y no se vuelve a pagar una llamada.

**Crear proyecto** arma un proyecto `planificado` con las líneas de `asignaciones` de los componentes que siguen existiendo. No crea movimientos y no baja el stock. El descuento sigue siendo el botón Armar del proyecto.

Hay un tope de 8 generaciones por día (día de Argentina, UTC−3). Si se pasa, el botón queda deshabilitado y un toast lo explica. La ruta espera como máximo 90 segundos, dentro del tope de Hobby (300). La llamada corta a los 50 segundos para poder avisar si se cuelga, en vez de quedarse hasta el corte de la plataforma.

Sin `OPENAI_API_KEY` la página lo dice y no muestra el botón. El modelo por defecto es `gpt-4o-mini`. `OPENAI_MODEL` lo cambia.

### Migración

`0003_sugerencias` ya está aplicada. Crea `sugerencias_generaciones`.

```bash
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:migrate
```

El build de Vercel no migra solo. Si el código llega antes que esta tabla, la página de sugerencias falla.

## Almacenes

El lugar físico es un almacén (tupper, caja o cajón) con un número propio, `T-01`, `T-02`, y compartimentos numerados del 1 en adelante. Un componente puede estar en varios compartimentos, con una cantidad en cada uno (`ubicaciones_componente`).

La suma se compara con el stock. Si faltan unidades por ubicar, o si las ubicaciones suman más que el stock, la ficha y la grilla lo avisan. Guardar un lugar no modifica el stock: eso sigue siendo un movimiento.

En la barra, el buscador de código acepta `T-03` o `T-03/5` y abre ese almacén (y resalta el compartimento). La lista de componentes filtra por almacén y por «sin ubicar». Cada almacén tiene una etiqueta para imprimir, con el número grande y un QR que abre su URL.

No se puede borrar un almacén que todavía tiene componentes. Los números no se reutilizan.

### Migración

**Hay que correr la migración `0004` en producción antes de desplegar este código.** `0003_sugerencias` ya está aplicada. La nueva es `drizzle/0004_almacenes.sql`: crea `almacenes`, `compartimentos` y `ubicaciones_componente`.

```bash
DATABASE_URL_UNPOOLED="postgresql://...sin-pooler..." npm run db:migrate
```

El build de Vercel no migra solo. Si el código llega antes que estas tablas, Almacenes falla.

## Modelo

| Tabla | Uso ahora | Más adelante |
| --- | --- | --- |
| `componentes` | ABM y foto (`imagen_url`, opcional). Estado `en_stock`, `pendiente` o `descartado` | alertas de stock mínimo |
| `almacenes` | tupper, caja o cajón. Número `T-01` autogenerado, nombre, color y foto opcionales | — |
| `compartimentos` | espacios `1..N` de un almacén, con etiqueta opcional | — |
| `ubicaciones_componente` | cantidad de un componente en un compartimento. No mueve el stock | — |
| `ubicaciones` | tabla vieja, sin uso en la interfaz (`caja` o `cajon`, con padre opcional) | — |
| `proyectos` | ABM. Estado `planificado`, `en_armado` o `terminado`, con notas | — |
| `asignaciones` | plan del proyecto (cantidad). No descuenta stock | — |
| `movimientos` | historial. Un egreso o un ingreso puede apuntar a un proyecto | — |
| `sugerencias_generaciones` | última tanda de ideas y el cupo del día. No mueve stock | — |

Borrar un componente borra sus asignaciones y sus lugares. Si tiene movimientos, el borrado se rechaza para no perder el historial. Borrar un almacén se rechaza si algún compartimento tiene componentes.

## Próximos pasos

Alertas de stock mínimo e importar compras de Mercado Libre.
