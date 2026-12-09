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

Entra a [http://127.0.0.1:4000](http://127.0.0.1:4000). Con la misma revisión del proyecto, un equipo nuevo carga los mismos 100 productos con sus SKU y fotos WebP, además del stock inicial, las cuentas y el historial ficticio de la presentación. Compose también agrega los productos nuevos a un volumen existente y conserva los cambios operativos de cada integrante. Solo se necesita Docker Desktop.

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

Los pedidos online permiten elegir retiro en sucursal o envío a domicilio. Para el envío se solicita el nombre del destinatario, el teléfono, la dirección, la comuna y la región, con una referencia opcional. El cliente y Bodega pueden consultar esos datos desde el pedido. En Preparación y entregas, Bodega ve el nombre, el SKU y la cantidad de cada producto.

Los productos se reservan al confirmar; el stock físico se descuenta al entregar un retiro o al despachar un pedido a domicilio. La confirmación final de domicilio no repite el descuento.

Bodega solicita los ajustes manuales desde Inventario e indica el producto, el cambio de unidades y el motivo. Jefatura revisa la solicitud en **Ajustes de inventario**, donde ve el stock actual y las unidades reservadas. Cuando aprueba, el sistema actualiza el stock y registra el movimiento. Bodega puede seguir el estado de sus solicitudes desde el mismo módulo.

| Rol | Funciones |
| --- | --- |
| Cliente | Consulta el catálogo, arma el carrito, reserva online y sigue sus pedidos. |
| Vendedor | Usa la misma tienda que el cliente para consultar el catálogo, armar el carrito y registrar la venta presencial. Puede consultar sus propias ventas. |
| Bodega | Consulta inventario, solicita ajustes, prepara y entrega pedidos, y solicita y recibe reposiciones. |
| Jefatura | Consulta indicadores e informes y decide sobre ajustes de inventario y reposiciones. |
| Administrador | Gestiona usuarios, roles y accesos, y monitorea inventario, pedidos, reposiciones e indicadores. |

En **Detalle de ventas**, Jefatura puede buscar por el número exacto de una venta (por ejemplo, `#124`) o filtrar por canal. El informe muestra las ventas presenciales confirmadas y los pedidos online entregados, con sus cantidades, precios unitarios registrados y subtotales por producto.

## Power BI para la presentación

Con Docker Compose en ejecución, conecta tu informe en Power BI Desktop a **PostgreSQL**. El servidor es `127.0.0.1:5434` y la base es `pcfactory`. Si Power BI solicita credenciales, elige **Base de datos** e ingresa el usuario de lectura `pcfactory_bi` y la contraseña de demostración `pcfactory-bi-demo`.

El modelo de `PC Factory KPI.pbip` usa las vistas `analitica.productos`, `analitica.ventas` y `analitica.reposiciones` cuando el parámetro `UsarPostgreSQL` está activado. Usa **Inicio → Actualizar** después de que Jefatura apruebe un ajuste, o después de otros cambios de inventario. Puedes guardar el informe en Power BI Desktop para conservar la última carga en el equipo.

En Reposiciones, las columnas visibles muestran la fecha registrada o el estado correspondiente, como **Por decidir**, **Por recibir** o **No aplica**. Las columnas de fecha y duración numéricas siguen disponibles en el modelo para los cálculos. El promedio de reposición usa las solicitudes con duración registrada.

La carga inicial incluye 100 productos, 128 ventas y 22 solicitudes de reposición. Las fechas del historial ficticio son fijas para comparar los mismos registros entre equipos. Volver a levantar Compose conserva las ventas y movimientos existentes y agrega los productos de la demo que falten.

El margen usa el costo de catálogo como estimación. La rotación de inventario y la exactitud se mantienen pendientes porque requieren saldos históricos y resultados de conteos físicos.

Los listados se consultan en PostgreSQL de 10 registros por página. Los filtros y el orden se aplican en el servidor; la búsqueda espera 400 ms sin escribir y cancela solicitudes anteriores. Las respuestas de listados tienen la forma `{items, total, page, pageSize, totalPages, summary}`.

Durante la carga de la demo, Compose copia los WebP del repositorio a la tabla `imagen_producto` de PostgreSQL. La tienda solicita a la API la versión de 320 o 640 píxeles según el tamaño de pantalla. Las referencias de origen y las instrucciones para mantener las fotos están en [frontend/scripts/](frontend/scripts/README.md).

El sistema no procesa pagos reales, no emite documentos tributarios y no integra transportistas ni tarifas de envío.
