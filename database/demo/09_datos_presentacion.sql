BEGIN;

-- Evita duplicar existencias y movimientos si se levanta la demo en paralelo.
SELECT pg_advisory_xact_lock(970009);

WITH ventas_demo AS (
  SELECT id, canal, substring(referencia FROM '^DEMO-([0-9]{4})$')::int AS numero
  FROM venta
  WHERE referencia ~ '^DEMO-[0-9]{4}$'
)
UPDATE venta v
SET usuario_id=COALESCE(v.usuario_id,u.id),
    metodo_pago=COALESCE(v.metodo_pago,
      CASE WHEN v.canal='PRESENCIAL'
           THEN (ARRAY['TARJETA','EFECTIVO','TRANSFERENCIA'])[1+(demo.numero%3)] END)
FROM ventas_demo demo
JOIN usuario u ON u.email=CASE WHEN demo.canal='PRESENCIAL' THEN 'vendedor@demo.test'
  ELSE (ARRAY['cliente@demo.test','cliente02@demo.test','cliente03@demo.test',
              'cliente04@demo.test','cliente05@demo.test','cliente06@demo.test'])[1+((demo.numero/3)%6)] END
WHERE v.id=demo.id AND (v.usuario_id IS NULL OR (v.canal='PRESENCIAL' AND v.metodo_pago IS NULL));

UPDATE movimiento_inventario m
SET usuario_id=COALESCE(m.usuario_id,u.id),
    tipo=CASE WHEN v.canal='ONLINE' THEN 'SALIDA_RETIRO' ELSE 'SALIDA_VENTA' END
FROM venta v
JOIN usuario u ON u.email=CASE WHEN v.canal='ONLINE' THEN 'bodega@demo.test' ELSE 'vendedor@demo.test' END
WHERE m.venta_id=v.id AND v.referencia ~ '^DEMO-[0-9]{4}$'
  AND m.motivo='Venta histórica simulada'
  AND (m.usuario_id IS NULL OR m.tipo<>CASE WHEN v.canal='ONLINE' THEN 'SALIDA_RETIRO' ELSE 'SALIDA_VENTA' END);

UPDATE solicitud_reposicion s
SET solicitado_por=COALESCE(s.solicitado_por,bodega.id),
    decidido_por=COALESCE(s.decidido_por,CASE WHEN s.decidida_en IS NOT NULL THEN jefatura.id END)
FROM usuario bodega CROSS JOIN usuario jefatura
WHERE bodega.email='bodega@demo.test' AND jefatura.email='jefatura@demo.test'
  AND s.observaciones ~ '^Solicitud ficticia histórica # [0-9]+$'
  AND (s.solicitado_por IS NULL OR (s.decidida_en IS NOT NULL AND s.decidido_por IS NULL));

WITH ejemplos(numero, sku, antiguedad, plazo, cantidad) AS (
  VALUES (1,'PFA078',12,2,8), (2,'PFA079',13,4,6), (3,'PFA140',14,3,5),
         (4,'PFA141',15,5,4), (5,'PFA142',16,6,7), (6,'PFA143',17,1,12),
         (7,'PFA144',18,7,10), (8,'PFA145',19,5,6), (9,'PFA146',20,8,9),
         (10,'PFA148',21,3,10), (11,'PFA149',22,4,16), (12,'PFA150',23,6,8)
), origen AS (
  SELECT e.*, p.id AS producto_id, p.proveedor_id, bodega.id AS encargado, jefatura.id AS jefatura,
         base.fecha-e.antiguedad*INTERVAL '1 day' AS creada_en,
         'Reposición histórica demo BI '||lpad(e.numero::text,2,'0') AS referencia
  FROM ejemplos e
  JOIN producto p ON p.sku=e.sku
  JOIN inventario i ON i.producto_id=p.id
  CROSS JOIN (SELECT MIN(creada_en) AS fecha FROM solicitud_reposicion
              WHERE observaciones ~ '^Solicitud ficticia histórica # [0-9]+$') base
  JOIN usuario bodega ON bodega.email='bodega@demo.test'
  JOIN usuario jefatura ON jefatura.email='jefatura@demo.test'
  WHERE base.fecha IS NOT NULL
), nuevas AS (
  INSERT INTO solicitud_reposicion
    (proveedor_id, solicitado_por, decidido_por, estado, observaciones, creada_en, decidida_en, recibida_en)
  SELECT proveedor_id, encargado, jefatura, 'RECIBIDA', referencia, creada_en,
         creada_en+INTERVAL '4 hours', creada_en+plazo*INTERVAL '1 day'
  FROM origen
  WHERE NOT EXISTS (SELECT FROM solicitud_reposicion s WHERE s.observaciones=origen.referencia)
  RETURNING id, observaciones, recibida_en
), detalles AS (
  INSERT INTO detalle_reposicion(solicitud_id, producto_id, cantidad)
  SELECT n.id,o.producto_id,o.cantidad FROM nuevas n JOIN origen o ON o.referencia=n.observaciones
  RETURNING solicitud_id,producto_id,cantidad
), entradas AS (
  INSERT INTO movimiento_inventario(producto_id, usuario_id, tipo, cantidad, motivo, creado_en)
  SELECT d.producto_id,o.encargado,'RECEPCION',d.cantidad,'Recepción histórica demo BI #'||n.id,n.recibida_en
  FROM detalles d JOIN nuevas n ON n.id=d.solicitud_id JOIN origen o ON o.referencia=n.observaciones
  RETURNING producto_id,cantidad
)
UPDATE inventario i
SET stock_fisico=i.stock_fisico+totales.unidades, actualizado_en=NOW()
FROM (SELECT producto_id, SUM(cantidad)::int AS unidades FROM entradas GROUP BY producto_id) totales
WHERE i.producto_id=totales.producto_id;

-- Las ventas cerradas dan variedad a la evolución por canal y al ranking.
WITH ejemplos(numero, sku, dias, cantidad, tipo_entrega, pago) AS (
  VALUES (1,'PFA078',2,3,NULL,'TARJETA'), (2,'PFA079',3,4,'RETIRO_SUCURSAL',NULL),
         (3,'PFA140',4,2,NULL,'TRANSFERENCIA'), (4,'PFA141',5,1,'DOMICILIO',NULL),
         (5,'PFA143',6,5,NULL,'EFECTIVO'), (6,'PFA144',7,3,'DOMICILIO',NULL),
         (7,'PFA148',8,4,NULL,'TARJETA'), (8,'PFA149',9,5,'RETIRO_SUCURSAL',NULL)
), origen AS (
  SELECT e.*, p.id AS producto_id, p.precio, vendedor.id AS vendedor, bodega.id AS bodega, cliente.id AS cliente,
         base.fecha-e.dias*INTERVAL '1 day' AS creada_en,
         'BI-VENTA-'||lpad(e.numero::text,2,'0') AS referencia
  FROM ejemplos e
  JOIN producto p ON p.sku=e.sku
  CROSS JOIN (SELECT MIN(creado_en) AS fecha FROM venta WHERE referencia ~ '^DEMO-[0-9]{4}$') base
  JOIN usuario vendedor ON vendedor.email='vendedor@demo.test'
  JOIN usuario bodega ON bodega.email='bodega@demo.test'
  JOIN usuario cliente ON cliente.email='cliente@demo.test'
  WHERE base.fecha IS NOT NULL
), disponibles AS MATERIALIZED (
  SELECT o.* FROM origen o JOIN inventario i ON i.producto_id=o.producto_id
  WHERE i.stock_fisico-i.stock_reservado>=o.cantidad
    AND NOT EXISTS (SELECT FROM venta v WHERE v.referencia=o.referencia)
  ORDER BY i.producto_id FOR UPDATE OF i
), nuevas AS (
  INSERT INTO venta(referencia, usuario_id, canal, tipo_entrega, estado, metodo_pago, total, creado_en)
  SELECT referencia, CASE WHEN tipo_entrega IS NULL THEN vendedor ELSE cliente END,
         CASE WHEN tipo_entrega IS NULL THEN 'PRESENCIAL' ELSE 'ONLINE' END, tipo_entrega,
         CASE WHEN tipo_entrega IS NULL THEN 'CONFIRMADA' ELSE 'ENTREGADA' END,
         pago, cantidad*precio, creada_en
  FROM disponibles ON CONFLICT(referencia) DO NOTHING
  RETURNING id, referencia
), detalles AS (
  INSERT INTO detalle_venta(venta_id, producto_id, cantidad, precio_unitario)
  SELECT v.id,o.producto_id,o.cantidad,o.precio FROM nuevas v JOIN disponibles o USING(referencia)
  RETURNING venta_id,producto_id,cantidad
), salidas AS (
  INSERT INTO movimiento_inventario(producto_id, usuario_id, venta_id, tipo, cantidad, motivo, creado_en)
  SELECT d.producto_id,CASE WHEN o.tipo_entrega IS NULL THEN o.vendedor ELSE o.bodega END,v.id,
         CASE o.tipo_entrega WHEN 'DOMICILIO' THEN 'SALIDA_ENVIO'
              WHEN 'RETIRO_SUCURSAL' THEN 'SALIDA_RETIRO' ELSE 'SALIDA_VENTA' END,
         d.cantidad,'Venta histórica demo BI',o.creada_en
  FROM detalles d JOIN nuevas v ON v.id=d.venta_id JOIN disponibles o USING(referencia)
  RETURNING producto_id,cantidad
)
UPDATE inventario i SET stock_fisico=i.stock_fisico-salidas.cantidad,actualizado_en=NOW()
FROM salidas WHERE i.producto_id=salidas.producto_id;

-- Reproduce el punto de partida de la presentación solo en sus solicitudes originales.
-- Los volúmenes que ya registraron las recepciones conservan sus existencias.
WITH ejemplos(numero, estado_inicial, horas_decision, horas_recepcion) AS (
  VALUES (1,'PENDIENTE',3,22), (2,'PENDIENTE',3,32), (3,'PENDIENTE',3,48), (4,'PENDIENTE',3,54),
         (5,'APROBADA',24,72), (6,'APROBADA',24,82), (7,'APROBADA',24,96),
         (8,'RECHAZADA',24,120), (9,'RECHAZADA',24,150)
), recibidas AS (
  UPDATE solicitud_reposicion s
  SET estado='RECIBIDA', decidido_por=jefatura.id,
      decidida_en=s.creada_en+e.horas_decision*INTERVAL '1 hour',
      recibida_en=s.creada_en+e.horas_recepcion*INTERVAL '1 hour'
  FROM ejemplos e CROSS JOIN usuario jefatura
  WHERE jefatura.email='jefatura@demo.test'
    AND s.observaciones='Solicitud ficticia histórica # '||e.numero
    AND s.creada_en=TIMESTAMPTZ '2026-12-03 15:59:13.755168+00'-e.numero*INTERVAL '1 day'
    AND s.estado=e.estado_inicial
    AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.tipo='RECEPCION'
                     AND m.motivo IN ('Recepción ficticia completada #'||s.id,'Recepción solicitud #'||s.id))
  RETURNING s.id,s.solicitado_por,s.recibida_en
), entradas AS (
  INSERT INTO movimiento_inventario(producto_id,usuario_id,tipo,cantidad,motivo,creado_en)
  SELECT d.producto_id,r.solicitado_por,'RECEPCION',d.cantidad,'Recepción ficticia completada #'||r.id,r.recibida_en
  FROM recibidas r JOIN detalle_reposicion d ON d.solicitud_id=r.id
  ORDER BY r.id,d.producto_id
  RETURNING producto_id,cantidad
)
UPDATE inventario i SET stock_fisico=i.stock_fisico+totales.unidades,actualizado_en=NOW()
FROM (SELECT producto_id,SUM(cantidad)::int AS unidades FROM entradas GROUP BY producto_id) totales
WHERE i.producto_id=totales.producto_id;

COMMIT;
