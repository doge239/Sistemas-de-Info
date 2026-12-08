import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {readdir,readFile} from 'node:fs/promises';
const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:10000});
const demo=[
 ['Administrador Demo','admin@demo.test','ADMINISTRADOR'],
 ['Vendedor Demo','vendedor@demo.test','VENDEDOR'],
 ['Bodega Demo','bodega@demo.test','BODEGA'],
 ['Jefatura Demo','jefatura@demo.test','JEFATURA'],
 ['Cliente Demo','cliente@demo.test','CLIENTE'],
 ['Cliente Demo 2','cliente02@demo.test','CLIENTE'],
 ['Cliente Demo 3','cliente03@demo.test','CLIENTE'],
 ['Cliente Demo 4','cliente04@demo.test','CLIENTE'],
 ['Cliente Demo 5','cliente05@demo.test','CLIENTE'],
 ['Cliente Demo 6','cliente06@demo.test','CLIENTE']
];

async function seedProductImages() {
 const folder=new URL('../../frontend/public/images/products/',import.meta.url);
 const skus=[], widths=[], images=[];
 for(const file of (await readdir(folder)).sort()){
  const match=/^(PFA[0-9]{3})-(320|640)\.webp$/.exec(file);
  if(!match)continue;
  const [,sku,width]=match;
  skus.push(sku);
  widths.push(Number(width));
  images.push(await readFile(new URL(file,folder)));
 }
 await db.query(`INSERT INTO imagen_producto AS imagen(producto_id,ancho,webp)
  SELECT p.id,d.ancho,d.webp
  FROM unnest($1::text[],$2::integer[],$3::bytea[]) AS d(sku,ancho,webp)
  JOIN producto p ON p.sku=d.sku
  ON CONFLICT (producto_id,ancho) DO UPDATE SET webp=EXCLUDED.webp
  WHERE imagen.webp IS DISTINCT FROM EXCLUDED.webp`,[skus,widths,images]);
}

try {
 const hash=await bcrypt.hash('Demo2026!',12);
 for(const [nombre,email,rol] of demo){
  await db.query(`INSERT INTO usuario(nombre,email,clave_hash,rol_id) VALUES($1,$2,$3,(SELECT id FROM rol WHERE nombre=$4)) ON CONFLICT(email) DO NOTHING`,[nombre,email,hash,rol]);
 }
 if(process.argv.includes('--presentation')){
  for(const fixture of ['07_imagenes_producto.sql','demo/09_datos_presentacion.sql','demo/10_catalogo_ampliado.sql']){
   const sql=await readFile(new URL(`../../database/${fixture}`,import.meta.url),'utf8');
   await db.query(sql);
  }
  await seedProductImages();
 }
 console.log('Cuentas de DEMOSTRACION creadas. Contraseña temporal: Demo2026!');
} catch(e) {console.error(e);process.exitCode=1;} finally {await db.end();}
