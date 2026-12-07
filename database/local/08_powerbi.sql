BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pcfactory_bi') THEN
    CREATE ROLE pcfactory_bi LOGIN PASSWORD 'pcfactory-bi-demo';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS analitica;

CREATE OR REPLACE VIEW analitica.productos AS
SELECT p.id AS producto_id, p.sku, p.nombre AS producto, c.nombre AS categoria, pr.nombre AS proveedor,
       p.activo, i.stock_fisico, i.stock_reservado, i.stock_minimo,
       i.stock_fisico-i.stock_reservado AS disponible,
       CASE WHEN NOT p.activo THEN 'Inactivo'
            WHEN i.stock_fisico=i.stock_reservado THEN 'Sin stock'
            WHEN i.stock_fisico-i.stock_reservado<=i.stock_minimo THEN 'Bajo mínimo'
            ELSE 'Disponible' END AS estado_stock
FROM public.producto p
JOIN public.categoria c ON c.id=p.categoria_id
JOIN public.proveedor pr ON pr.id=p.proveedor_id
LEFT JOIN public.inventario i ON i.producto_id=p.id;

CREATE OR REPLACE VIEW analitica.ventas AS
SELECT v.id AS venta_id, (v.creado_en AT TIME ZONE 'America/Santiago')::date AS fecha, v.canal,
       d.producto_id, d.cantidad, d.cantidad*d.precio_unitario AS importe, d.cantidad*p.costo AS costo_total
FROM public.venta v
JOIN public.detalle_venta d ON d.venta_id=v.id
JOIN public.producto p ON p.id=d.producto_id
WHERE v.estado IN ('CONFIRMADA','ENTREGADA');

CREATE OR REPLACE VIEW analitica.reposiciones AS
SELECT s.id AS solicitud_id, s.estado,
       (s.creada_en AT TIME ZONE 'America/Santiago')::date AS fecha,
       (s.decidida_en AT TIME ZONE 'America/Santiago')::date AS fecha_decision,
       (s.recibida_en AT TIME ZONE 'America/Santiago')::date AS fecha_recepcion,
       pr.nombre AS proveedor, d.producto_id, d.cantidad,
       (EXTRACT(EPOCH FROM (s.recibida_en-s.creada_en))/86400)::double precision AS dias_reposicion
FROM public.solicitud_reposicion s
JOIN public.proveedor pr ON pr.id=s.proveedor_id
JOIN public.detalle_reposicion d ON d.solicitud_id=s.id;

GRANT CONNECT ON DATABASE pcfactory TO pcfactory_bi;
GRANT USAGE ON SCHEMA analitica TO pcfactory_bi;
GRANT SELECT ON analitica.productos, analitica.ventas, analitica.reposiciones TO pcfactory_bi;

COMMIT;
