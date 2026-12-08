import 'dotenv/config';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createApp} from './app.js';

if (!process.env.DATABASE_URL || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  console.error('Configura DATABASE_URL y un JWT_SECRET seguro en backend/.env');
  process.exit(1);
}
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL,
 max: 5, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
try {
  for (const file of ['06_ajustes_inventario.sql', '07_imagenes_producto.sql']) {
    const migration = await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8');
    await db.query(migration);
  }
  const app=createApp(db,process.env.JWT_SECRET);
  const port=Number(process.env.PORT)||4000;
  const host=process.env.HOST||'127.0.0.1';
  app.listen(port,host,()=>console.log(`PC Factory: http://${host}:${port}`));
} catch (error) {
  console.error('No se pudo preparar la base de datos de PC Factory:', error.message);
  await db.end();
  process.exitCode = 1;
}
