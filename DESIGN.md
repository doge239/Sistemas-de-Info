# PC Factory Antofagasta

Esta guía sigue el formato de [Awesome DESIGN.md](https://github.com/voltagent/awesome-design-md) y adapta los fondos neutros, las divisiones finas y la jerarquía de herramientas internas de [la referencia de Retool](https://getdesign.md/retool/design-md) a los flujos de la sucursal.

## Superficies y texto

- Fondo de trabajo `#f5f5f0`, paneles `#fff` y navegación `#202521`. Usar bordes de 1 px en `#dfe3d9` para separar grupos de información.
- Reservar el color de cada área para el módulo activo y las acciones principales. Usar colores de estado consistentes en toda la aplicación.
- Usar la tipografía del sistema para poder trabajar sin conexión. Los títulos indican la tarea y las cifras usan números tabulares.

## Espacio de cada perfil

- **Administración** abre el directorio de cuentas. La tabla y el formulario de alta quedan en la misma vista. El resumen operativo sigue en la navegación.
- **Ventas** comparte la tienda de Cliente, con categorías, buscador y fichas con SKU, disponibilidad y precio. En el carrito selecciona el medio de pago y confirma la venta presencial.
- **Bodega** abre existencias y tiene accesos directos a preparación de pedidos y reposiciones. El ajuste de stock aparece junto a la tabla cuando hay espacio.
- **Jefatura** ve primero las decisiones pendientes y el total vendido del día. El historial por canal y el estado de inventario dan contexto a esas decisiones.
- **Cliente** ve sus propios pedidos con fecha, total, estado y forma de entrega. La tienda y el carrito siguen accesibles desde esa vista.

## Componentes y adaptación

- Los encabezados de módulo ocupan una sola franja. Evitar banners de bienvenida, ilustraciones decorativas y textos que repiten los botones.
- Ordenar las acciones por frecuencia de uso. Las tablas conservan sus controles de paginación y permiten desplazamiento horizontal en pantallas estrechas.
- En móvil, apilar formularios y resúmenes, mantener visibles los nombres de módulos y usar controles con un área de pulsación de al menos 44 px.
