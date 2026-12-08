BEGIN;
SELECT pg_advisory_xact_lock(hashtext('pcfactory.solicitud_ajuste_inventario'));

CREATE TABLE IF NOT EXISTS solicitud_ajuste_inventario (
  id BIGSERIAL PRIMARY KEY,
  producto_id BIGINT NOT NULL REFERENCES producto(id),
  solicitado_por BIGINT NOT NULL REFERENCES usuario(id),
  decidido_por BIGINT REFERENCES usuario(id),
  movimiento_id BIGINT UNIQUE REFERENCES movimiento_inventario(id),
  delta INTEGER NOT NULL CHECK(delta BETWEEN -10000 AND 10000 AND delta <> 0),
  motivo TEXT NOT NULL CHECK(char_length(btrim(motivo)) >= 5),
  estado VARCHAR(12) NOT NULL DEFAULT 'PENDIENTE' CHECK(estado IN ('PENDIENTE','APROBADA','RECHAZADA')),
  creada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decidida_en TIMESTAMPTZ,
  CHECK ((estado = 'PENDIENTE') = (decidido_por IS NULL AND decidida_en IS NULL)),
  CHECK ((decidido_por IS NULL) = (decidida_en IS NULL)),
  CHECK ((estado = 'APROBADA') = (movimiento_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_solicitud_ajuste_estado_id ON solicitud_ajuste_inventario(estado,id DESC);
CREATE INDEX IF NOT EXISTS idx_solicitud_ajuste_solicitante_id ON solicitud_ajuste_inventario(solicitado_por,id DESC);
COMMIT;
