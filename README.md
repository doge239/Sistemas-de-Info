# PC Factory

Tienda y sistema de gestión para la sucursal de Antofagasta. Prototipo académico con datos ficticios.

## Estructura

- `frontend/`: React, Vite, estilos e imágenes WebP.
- `backend/`: API Express, autenticación, permisos, ventas e inventario.
- `database/`: esquema, datos iniciales y migraciones de PostgreSQL.
- `compose.yaml`, `Dockerfile`: entorno local para la presentación.

## Ejecutar en el equipo de cada integrante

Todos los integrantes deben usar la misma revisión del repositorio. En cada equipo, abre Docker Desktop y ejecuta desde la raíz del proyecto con internet para la preparación inicial:

```powershell
docker compose up -d --build --wait
```

Entra a [http://127.0.0.1:4000](http://127.0.0.1:4000). La imagen de la aplicación contiene la tienda, la API y las imágenes WebP del catálogo. PostgreSQL almacena los productos y sus SKU, que la tienda usa para encontrar las imágenes. La base se inicializa con el mismo catálogo, ventas ficticias y cuentas demo en cada equipo. Cada integrante guarda sus propios cambios en un volumen local. Solo se necesita Docker Desktop.

## Presentación sin internet

Para la presentación, abre Docker Desktop y usa las imágenes que ya quedaron guardadas en el equipo:

```powershell
docker compose up -d --no-build --pull never --wait
```

La tienda y la API comparten la misma dirección local. Puedes comprobar la conexión con PostgreSQL en [http://127.0.0.1:4000/api/salud](http://127.0.0.1:4000/api/salud).

| Perfil | Correo |
| --- | --- |
| Administrador | `admin@demo.test` |
| Vendedor | `vendedor@demo.test` |
| Bodega | `bodega@demo.test` |
| Jefatura | `jefatura@demo.test` |
| Cliente | `cliente@demo.test` |

Todas las cuentas de la demo usan la contraseña `Demo2026!`. Para cerrar la aplicación y conservar los datos, usa `docker compose down`.

## Desarrollo local con Node.js

Para editar el proyecto con recarga automática, primero arranca Docker Compose con el comando de preparación. Luego detén la tienda de Docker con `docker compose stop app` para liberar el puerto 4000. PostgreSQL sigue disponible en `127.0.0.1:5434`.

En una terminal:

```powershell
cd backend
Copy-Item .env.example .env
npm ci
npm run dev
```

En otra terminal:

```powershell
cd frontend
npm ci
npm run dev
```

La tienda abre en [http://127.0.0.1:5173](http://127.0.0.1:5173) y Vite reenvía las solicitudes `/api` al backend en el puerto 4000.

## Funcionamiento

El catálogo es público y permite armar el carrito antes de ingresar. El registro crea siempre una cuenta Cliente. Solo Administrador puede cambiar roles, crear usuarios internos o desactivar cuentas.

Los pedidos online permiten elegir retiro en sucursal o envío a domicilio. Por ahora solo se guarda la opción, sin solicitar dirección ni datos adicionales. Los productos se reservan al confirmar; el stock físico se descuenta al entregar un retiro o al despachar un pedido a domicilio. La confirmación final de domicilio no repite el descuento.

Vendedor registra ventas presenciales y pedidos a nombre de cuentas Cliente. Bodega ajusta existencias, prepara, entrega o cancela pedidos, y solicita y recibe reposiciones. Jefatura supervisa la operación y aprueba o rechaza reposiciones. Administración supervisa la operación y administra roles, activaciones y desactivaciones. Cliente compra y consulta sus propios pedidos.

## Power BI para la presentación

Para la presentación, abre `PC Factory KPI - Presentacion.pbix` desde el Escritorio en Power BI Desktop. El archivo conserva los datos de la última carga y contiene tres páginas, Inventario, Ventas y Reposiciones. El informe permite filtrar por fecha, categoría, proveedor, producto o canal, según la página.

Power BI usa PostgreSQL en Docker como origen, con el parámetro `UsarPostgreSQL` activado. En la primera conexión de cada equipo, usa autenticación de base de datos con el usuario de lectura `pcfactory_bi` y la contraseña de demostración `pcfactory-bi-demo`. El servidor es `127.0.0.1:5434` y la base es `pcfactory`. Una vez conectado, usa **Inicio → Actualizar** para traer datos nuevos. El archivo de presentación conserva los datos de la última carga para abrirlo sin conexión.

En Reposiciones, las columnas visibles muestran la fecha registrada o el estado correspondiente, como **Por decidir**, **Por recibir** o **No aplica**. Las columnas de fecha y duración numéricas siguen disponibles en el modelo para los cálculos. El promedio de reposición usa las solicitudes con duración registrada.

La carga inicial de demostración de Docker incluye 128 ventas y 22 solicitudes. Al levantar Compose con la versión actual, se completan los registros ficticios y se agregan los casos históricos al volumen existente sin duplicar ventas ni movimientos.

El margen usa el costo de catálogo como estimación. La rotación de inventario y la exactitud se mantienen pendientes porque requieren saldos históricos y resultados de conteos físicos.

Los listados se consultan en PostgreSQL de 10 registros por página. Los filtros y el orden se aplican en el servidor; la búsqueda espera 400 ms sin escribir y cancela solicitudes anteriores. Las respuestas de listados tienen la forma `{items, total, page, pageSize, totalPages, summary}`.

Las imágenes WebP están en `frontend/public/images/products/`. Las herramientas para descargarlas y optimizarlas están en `frontend/scripts/`; sus instrucciones están en [frontend/public/images/README.md](frontend/public/images/README.md).

El sistema no procesa pagos reales, no emite documentos tributarios y no integra transportistas ni tarifas de envío.
