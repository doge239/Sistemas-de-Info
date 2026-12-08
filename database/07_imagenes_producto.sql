BEGIN;
SELECT pg_advisory_xact_lock(970007);

CREATE TABLE IF NOT EXISTS imagen_producto (
  producto_id BIGINT NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
  ancho INTEGER NOT NULL CHECK (ancho IN (320, 640)),
  webp BYTEA NOT NULL,
  PRIMARY KEY (producto_id, ancho)
);

COMMIT;
