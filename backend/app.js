import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {readPage} from './pagination.js';
import {deliveryFor, nextOrderStates} from './delivery.js';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export function createApp(db, secret) {
const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5173' }));
app.use(express.json({limit:'150kb'}));
app.use((req,_res,next)=>{req.body ??= {}; next();});
const R = {ADMIN:'ADMINISTRADOR',SELLER:'VENDEDOR',STORE:'BODEGA',BOSS:'JEFATURA',CLIENT:'CLIENTE'};
class Problem extends Error {constructor(message,status=400){super(message);this.status=status;}}
const fail = (message,status=400)=>{throw new Problem(message,status);};
const wrap = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const posInt = v => (typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v)) && Number.isSafeInteger(Number(v)) && Number(v)>0 ? Number(v) : null;
const text = v => typeof v==='string' ? v.trim() : '';
async function tx(fn){const c=await db.connect();try{await c.query('BEGIN');const out=await fn(c);await c.query('COMMIT');return out;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
const auth = wrap(async(req,_res,next)=>{
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  let identity;
  try {identity=jwt.verify(token,secret);} catch {fail('Inicia sesión para continuar',401);}
  const {rows}=await q(`SELECT u.id,u.nombre,u.email,r.nombre rol FROM usuario u JOIN rol r ON r.id=u.rol_id WHERE u.id=$1 AND u.activo`,[identity.id]);
  if(!rows.length)fail('Tu cuenta ya no está disponible. Inicia sesión con una cuenta activa.',401);
  req.user=rows[0];
  next();
});
function roles(...permitted){return (req,_res,next)=>permitted.includes(req.user?.rol)?next():next(new Problem('No tienes permisos para esta operación',403));}
const q = (sql, params=[]) => db.query(sql, params);
const stockSql=`SELECT p.id,p.sku,p.nombre,p.precio,i.stock_fisico,i.stock_reservado,i.stock_minimo
 FROM producto p JOIN inventario i ON i.producto_id=p.id WHERE p.id=$1 AND p.activo FOR UPDATE OF i`;

app.get('/api/salud',wrap(async(_req,res)=>{await q('SELECT 1');res.json({ok:true,base:'PostgreSQL'});}));
app.post('/api/auth/registro',wrap(async(req,res)=>{
 const nombre=text(req.body.nombre),email=text(req.body.email).toLowerCase(),clave=req.body.clave;
 if(nombre.length<3||nombre.length>100||email.length>150||!/^\S+@\S+\.\S+$/.test(email)||typeof clave!=='string'||clave.length<8||Buffer.byteLength(clave,'utf8')>72)
  fail('Ingresa un nombre (3 a 100 caracteres), correo válido y contraseña de al menos 8 caracteres (máximo 72 bytes)');
 const hash=await bcrypt.hash(clave,12);
 // El registro público nunca utiliza el rol ni el estado recibidos del navegador.
 try{
  const {rows:[user]}=await q(`INSERT INTO usuario(nombre,email,clave_hash,rol_id) VALUES($1,$2,$3,(SELECT id FROM rol WHERE nombre=$4)) RETURNING id,nombre,email`,[nombre,email,hash,R.CLIENT]);
  const identity={...user,rol:R.CLIENT};
  const token=jwt.sign(identity,secret,{expiresIn:'8h'});
  res.status(201).json({token,usuario:identity});
 }catch(e){if(e.code==='23505')fail('Este correo ya está registrado. Inicia sesión con tu cuenta.',409);throw e;}
}));
app.post('/api/auth/login',wrap(async(req,res)=>{
 const email=text(req.body.email).toLowerCase(), clave=req.body.clave;
 if(!email||!clave)fail('Correo y contraseña son obligatorios');
 const {rows}=await q(`SELECT u.id,u.nombre,u.email,u.clave_hash,u.activo,r.nombre AS rol
 FROM usuario u JOIN rol r ON r.id=u.rol_id WHERE u.email=$1`,[email]);
 const user=rows[0];
 if(!user||!user.activo||!await bcrypt.compare(String(clave),user.clave_hash)) fail('Credenciales incorrectas',401);
 const identity={id:user.id,nombre:user.nombre,email:user.email,rol:user.rol};
 const token=jwt.sign(identity,secret,{expiresIn:'8h'});
 res.json({token,usuario:identity});
}));
app.get('/api/auth/me',auth,wrap(async(req,res)=>{
 res.json(req.user);
}));
const availableStock='(i.stock_fisico-i.stock_reservado)';
const listProducts = includeInventory => wrap(async(req,res)=>{
 const filtro=text(req.query.buscar).slice(0,150),categoria=text(req.query.categoria);
 const proveedor=req.query.proveedor_id===undefined?null:posInt(req.query.proveedor_id);
 if(req.query.proveedor_id!==undefined&&!proveedor)fail('Proveedor inválido');
 const sorting={recommended:'p.id', 'price-up':'p.precio ASC,p.id', 'price-down':'p.precio DESC,p.id',name:'p.nombre,p.id'};
 if(includeInventory)sorting.prioridad=`CASE WHEN ${availableStock}=0 THEN 0 WHEN ${availableStock}<=i.stock_minimo THEN 1 ELSE 2 END, ${availableStock}, p.id`;
 const sort=text(req.query.sort)||'recommended';
 const order=Object.hasOwn(sorting,sort)?sorting[sort]:null;
 if(!order)fail('Orden inválido');
 const criticalFilter=includeInventory&&req.query.stock==='critico'?`AND ${availableStock}<=i.stock_minimo`:'';
 const from=`FROM producto p JOIN inventario i ON i.producto_id=p.id JOIN categoria c ON c.id=p.categoria_id
 ${includeInventory?'JOIN proveedor pr ON pr.id=p.proveedor_id':''}
 WHERE p.activo AND ($1='' OR p.nombre ILIKE '%'||$1||'%' OR p.sku ILIKE '%'||$1||'%' OR c.nombre ILIKE '%'||$1||'%')
 AND ($2='' OR c.nombre=$2) AND ($3::bigint IS NULL OR p.proveedor_id=$3) ${criticalFilter}`;
 const inventory=includeInventory?'i.stock_fisico,i.stock_reservado,i.stock_minimo,p.proveedor_id,pr.nombre proveedor,':'';
 res.json(await readPage(req.query,q,{sql:`SELECT p.id,p.sku,p.nombre,p.precio,p.categoria_id,c.nombre categoria,
 ${inventory}${availableStock} disponible,
 CASE WHEN ${availableStock}=0 THEN 'Sin stock' WHEN ${availableStock}<=i.stock_minimo THEN 'Bajo stock' ELSE 'En stock' END estado
 ${from}`,countSql:`SELECT COUNT(*) total ${from}`,params:[filtro,categoria,proveedor],order}));
});
app.get('/api/productos',listProducts(false));
app.get('/api/productos/:sku/imagen/:ancho.webp',wrap(async(req,res)=>{
 const {sku,ancho}=req.params;
 if(!['320','640'].includes(ancho))fail('Imagen no disponible',404);
 const {rows:[image]}=await q(`SELECT i.webp FROM imagen_producto i
  JOIN producto p ON p.id=i.producto_id WHERE p.sku=$1 AND i.ancho=$2`,[sku,Number(ancho)]);
 if(!image)fail('Imagen no disponible',404);
 res.type('image/webp').set('Cache-Control','public, max-age=3600').send(image.webp);
}));
app.get('/api/inventario',auth,roles(R.ADMIN,R.STORE),(_req,res,next)=>{
 res.set('Cache-Control','no-store');
 next();
},listProducts(true));
let categoryCache;
app.get('/api/categorias',wrap(async(_req,res)=>{
 if(!categoryCache||categoryCache.expires<Date.now()){
  const {rows}=await q('SELECT id,nombre FROM categoria ORDER BY nombre LIMIT 50');
  categoryCache={items:rows,expires:Date.now()+300000};
 }
 res.set('Cache-Control','public, max-age=300').json(categoryCache.items);
}));
const recognizedSaleStates="('CONFIRMADA','ENTREGADA')";
app.get('/api/indicadores',auth,roles(R.ADMIN,R.BOSS),wrap(async(_req,res)=>{
 const [stocks,ventas,pedidos,solicitudes,semanal]=await Promise.all([
  q(`SELECT COUNT(*)::int productos,COUNT(*) FILTER(WHERE stock_fisico-stock_reservado>0)::int disponibles,
    COUNT(*) FILTER(WHERE stock_fisico-stock_reservado=0)::int agotados,
    COUNT(*) FILTER(WHERE stock_fisico-stock_reservado>0 AND stock_fisico-stock_reservado<=stock_minimo)::int bajo_minimo,
    COUNT(*) FILTER(WHERE stock_fisico-stock_reservado>stock_minimo)::int sobre_minimo,
    COALESCE(SUM(stock_reservado),0)::int reservadas FROM inventario i
    JOIN producto p ON p.id=i.producto_id WHERE p.activo`),
  q(`SELECT COALESCE(SUM(total) FILTER (WHERE (creado_en AT TIME ZONE 'America/Santiago')::date=(NOW() AT TIME ZONE 'America/Santiago')::date
    AND estado IN ${recognizedSaleStates}),0) ventas_dia,
    COUNT(*) FILTER(WHERE canal='PRESENCIAL')::int presenciales,COUNT(*) FILTER(WHERE canal='ONLINE')::int online FROM venta`),
  q(`SELECT COUNT(*)::int pendientes FROM venta WHERE canal='ONLINE' AND estado IN('PENDIENTE','PREPARANDO','LISTO','EN_DESPACHO')`),
  q(`SELECT COUNT(*)::int pendientes FROM solicitud_reposicion WHERE estado='PENDIENTE'`),
  q(`SELECT to_char((creado_en AT TIME ZONE 'America/Santiago')::date,'YYYY-MM-DD') fecha,canal,SUM(total) total FROM venta
  WHERE (creado_en AT TIME ZONE 'America/Santiago')::date>=(NOW() AT TIME ZONE 'America/Santiago')::date-6
  AND estado IN ${recognizedSaleStates} GROUP BY 1,canal ORDER BY fecha,canal`)
 ]);
 res.json({stock:stocks.rows[0],ventas:ventas.rows[0],pedidos:pedidos.rows[0],reposiciones:solicitudes.rows[0],semanal:semanal.rows});
}));
function validateItems(items){
 if(!Array.isArray(items)||items.length<1||items.length>50)fail('Agrega entre 1 y 50 productos');
 const unique=new Map();
 for(const x of items){if(!x||typeof x!=='object'||Array.isArray(x))fail('Producto o cantidad inválida');const id=posInt(x.producto_id),cant=posInt(x.cantidad);if(!id||!cant||cant>100)fail('Producto o cantidad inválida');const total=(unique.get(id)||0)+cant;if(total>100)fail('Máximo 100 unidades por producto');unique.set(id,total);}
 return [...unique].sort((a,b)=>a[0]-b[0]);
}
async function createSale(req,canal){
 const items=validateItems(req.body.items),pago=canal==='PRESENCIAL'?text(req.body.metodo_pago).toUpperCase():null;
 const entrega=deliveryFor(req.body,canal);
 if(canal==='PRESENCIAL'&&!['EFECTIVO','TARJETA','TRANSFERENCIA','OTRO'].includes(pago))fail('Selecciona un método de pago válido');
 return tx(async c=>{
  const priced=[];
  for(const [id,cantidad] of items){
   const {rows}=await c.query(stockSql,[id]); const p=rows[0];
   if(!p)fail(`Producto ${id} no existe`,404);
   if(p.stock_fisico-p.stock_reservado<cantidad)fail(`Stock insuficiente para ${p.nombre}`,409);
   priced.push({id,cantidad,precio:p.precio});
  }
  const total=priced.reduce((sum,p)=>sum+p.cantidad*p.precio,0);
  const {rows:[sale]}=await c.query(`INSERT INTO venta(usuario_id,canal,estado,metodo_pago,total,tipo_entrega,datos_entrega) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.user.id,canal,canal==='PRESENCIAL'?'CONFIRMADA':'PENDIENTE',pago,total,entrega.tipo,entrega.datos]);
  for(const p of priced){
   await c.query('INSERT INTO detalle_venta(venta_id,producto_id,cantidad,precio_unitario) VALUES($1,$2,$3,$4)',[sale.id,p.id,p.cantidad,p.precio]);
   if(canal==='PRESENCIAL')await c.query('UPDATE inventario SET stock_fisico=stock_fisico-$1,actualizado_en=NOW() WHERE producto_id=$2',[p.cantidad,p.id]);
   else await c.query('UPDATE inventario SET stock_reservado=stock_reservado+$1,actualizado_en=NOW() WHERE producto_id=$2',[p.cantidad,p.id]);
   await c.query(`INSERT INTO movimiento_inventario(producto_id,usuario_id,venta_id,tipo,cantidad,motivo)
    VALUES($1,$2,$3,$4,$5,$6)`,[p.id,req.user.id,sale.id,canal==='PRESENCIAL'?'SALIDA_VENTA':'RESERVA',p.cantidad,'Transacción del sistema']);
  }
  return {...sale,items:priced};
 });
}
app.post('/api/ventas/presencial',auth,roles(R.SELLER),wrap(async(req,res)=>res.status(201).json(await createSale(req,'PRESENCIAL'))));
app.get('/api/ventas/mias',auth,roles(R.SELLER),wrap(async(req,res)=>{
 const where="WHERE usuario_id=$1 AND canal='PRESENCIAL'";
 res.json(await readPage(req.query,q,{
  sql:`SELECT id,creado_en,metodo_pago,total FROM venta ${where}`,
  countSql:`SELECT COUNT(*) total FROM venta ${where}`,
  params:[req.user.id],order:'creado_en DESC,id DESC'
 }));
}));
app.get('/api/ventas/detalle',auth,roles(R.BOSS),wrap(async(req,res)=>{
 res.set('Cache-Control','no-store');
 const canal=req.query.canal??'', buscar=text(req.query.buscar).slice(0,150);
 if(canal!==''&&!['PRESENCIAL','ONLINE'].includes(canal))fail('Canal de venta inválido');
 const saleQuery=req.query.venta_id??'';
 let saleId=null;
 if(saleQuery!==''){
  const number=text(saleQuery).replace(/^#\s*/,'');
  if(!/^\d{1,19}$/.test(number))fail('Ingresa un número de venta válido');
  const id=BigInt(number);
  if(id<1n||id>9223372036854775807n)fail('Ingresa un número de venta válido');
  saleId=id.toString();
 }
 const from=`FROM venta v
  JOIN detalle_venta d ON d.venta_id=v.id
  JOIN producto p ON p.id=d.producto_id
  WHERE v.estado IN ${recognizedSaleStates} AND ($1='' OR v.canal=$1)
    AND ($2='' OR p.nombre ILIKE '%'||$2||'%' OR p.sku ILIKE '%'||$2||'%')
    AND ($3::bigint IS NULL OR v.id=$3)`;
 res.json(await readPage(req.query,q,{
  sql:`SELECT d.id,v.id venta_id,v.creado_en,v.canal,p.sku,p.nombre,d.cantidad,d.precio_unitario,
    d.cantidad::bigint*d.precio_unitario subtotal ${from}`,
  countSql:`SELECT COUNT(*) total ${from}`,
  params:[canal,buscar,saleId],order:'v.creado_en DESC,v.id DESC,d.id'
 }));
}));
app.post('/api/pedidos/online',auth,roles(R.CLIENT),wrap(async(req,res)=>res.status(201).json(await createSale(req,'ONLINE'))));
function orderView(value){
 const view=text(value);
 if(view==='')return '';
 if(view==='activos')return " AND estado IN ('PENDIENTE','PREPARANDO','LISTO','EN_DESPACHO')";
 if(view==='finalizados')return " AND estado IN ('ENTREGADA','CANCELADA')";
 fail('Vista de pedidos inválida');
}
app.get('/api/pedidos/mios',auth,roles(R.CLIENT),wrap(async(req,res)=>{
 res.set('Cache-Control','no-store');
 const where=`WHERE usuario_id=$1 AND canal='ONLINE'${orderView(req.query.vista)}`;
 res.json(await readPage(req.query,q,{sql:`SELECT id,canal,estado,total,creado_en,tipo_entrega,datos_entrega FROM venta ${where}`,
 countSql:`SELECT COUNT(*) total FROM venta ${where}`,params:[req.user.id],order:'id DESC'}));
}));
app.get('/api/pedidos',auth,roles(R.ADMIN,R.STORE),wrap(async(req,res)=>{
 res.set('Cache-Control','no-store');
 const view=orderView(req.query.vista);
 res.json(await readPage(req.query,q,{sql:`SELECT v.id,v.estado,v.total,v.creado_en,v.tipo_entrega,v.datos_entrega,u.nombre cliente,
 COALESCE(details.productos,'[]'::jsonb) productos
 FROM venta v LEFT JOIN usuario u ON u.id=v.usuario_id
 LEFT JOIN LATERAL (
  SELECT jsonb_agg(jsonb_build_object('id', d.id, 'sku', p.sku, 'nombre', p.nombre, 'cantidad', d.cantidad)
    ORDER BY p.nombre,p.sku,d.id) productos
  FROM detalle_venta d JOIN producto p ON p.id=d.producto_id WHERE d.venta_id=v.id
 ) details ON TRUE WHERE v.canal='ONLINE'${view}`,
 countSql:`SELECT COUNT(*) total FROM venta WHERE canal='ONLINE'${view}`,order:'v.id DESC'}));
}));
app.patch('/api/pedidos/:id/estado',auth,roles(R.STORE),wrap(async(req,res)=>{
 const id=posInt(req.params.id),nuevo=text(req.body.estado).toUpperCase();if(!id||!['PREPARANDO','LISTO','EN_DESPACHO','ENTREGADA','CANCELADA'].includes(nuevo))fail('Estado inválido');
 const out=await tx(async c=>{
  const {rows}=await c.query(`SELECT id,estado,canal,tipo_entrega FROM venta WHERE id=$1 FOR UPDATE`,[id]);const sale=rows[0];
  if(!sale||sale.canal!=='ONLINE')fail('Pedido no encontrado',404);
  if(!nextOrderStates(sale).includes(nuevo))fail(`No se puede pasar de ${sale.estado} a ${nuevo}`,409);
  const salida=nuevo==='EN_DESPACHO'||(nuevo==='ENTREGADA'&&sale.tipo_entrega!=='DOMICILIO');
  if(salida||nuevo==='CANCELADA'){
   const {rows:details}=await c.query('SELECT producto_id,cantidad FROM detalle_venta WHERE venta_id=$1 ORDER BY producto_id',[id]);
   for(const d of details){
    await c.query('SELECT producto_id FROM inventario WHERE producto_id=$1 FOR UPDATE',[d.producto_id]);
    const stock=await c.query(salida ?
      `UPDATE inventario SET stock_fisico=stock_fisico-$1,stock_reservado=stock_reservado-$1,actualizado_en=NOW() WHERE producto_id=$2 AND stock_reservado>=$1` :
      `UPDATE inventario SET stock_reservado=stock_reservado-$1,actualizado_en=NOW() WHERE producto_id=$2 AND stock_reservado>=$1`,[d.cantidad,d.producto_id]);
    if(stock.rowCount!==1)fail('El stock reservado no coincide con el pedido',409);
    await c.query(`INSERT INTO movimiento_inventario(producto_id,usuario_id,venta_id,tipo,cantidad,motivo) VALUES($1,$2,$3,$4,$5,$6)`,
     [d.producto_id,req.user.id,id,salida?(sale.tipo_entrega==='DOMICILIO'?'SALIDA_ENVIO':'SALIDA_RETIRO'):'LIBERACION_RESERVA',d.cantidad,'Actualización pedido online']);
   }
  }
  const {rows:[updated]}=await c.query(`UPDATE venta SET estado=$1,actualizado_en=NOW() WHERE id=$2 RETURNING *`,[nuevo,id]);return updated;
 });res.json(out);
}));
app.get('/api/movimientos',auth,roles(R.ADMIN,R.STORE),wrap(async(req,res)=>{
 res.set('Cache-Control','no-store');
 res.json(await readPage(req.query,q,{sql:`SELECT m.id,m.tipo,m.cantidad,m.motivo,m.creado_en,p.nombre producto,u.nombre usuario
 FROM movimiento_inventario m JOIN producto p ON p.id=m.producto_id LEFT JOIN usuario u ON u.id=m.usuario_id`,
 countSql:'SELECT COUNT(*) total FROM movimiento_inventario',order:'m.id DESC'}));
}));
app.post('/api/inventario/ajuste',auth,roles(R.STORE),wrap(async(req,res)=>{
 const rawDelta=req.body.delta;
 const id=posInt(req.body.producto_id),delta=(typeof rawDelta==='number'||typeof rawDelta==='string'&&/^-?\d+$/.test(rawDelta))?Number(rawDelta):NaN,motivo=text(req.body.motivo);
 if(!id||!Number.isSafeInteger(delta)||delta===0||Math.abs(delta)>10000||motivo.length<5)fail('Producto, cantidad no nula y motivo de al menos 5 caracteres son obligatorios');
 const {rows:[request]}=await q(`INSERT INTO solicitud_ajuste_inventario(producto_id,solicitado_por,delta,motivo)
  SELECT p.id,$2,$3,$4 FROM producto p JOIN inventario i ON i.producto_id=p.id WHERE p.id=$1 AND p.activo
  RETURNING id,producto_id,delta,motivo,estado,creada_en`,[id,req.user.id,delta,motivo]);
 if(!request)fail('Producto no encontrado',404);
 res.status(201).json(request);
}));
app.get('/api/inventario/ajustes',auth,roles(R.STORE,R.BOSS),wrap(async(req,res)=>{
 res.set('Cache-Control','no-store');
 const estado=text(req.query.estado);
 if(estado&&!['PENDIENTE','APROBADA','RECHAZADA'].includes(estado))fail('Estado de ajuste inválido');
 const where="WHERE ($1='' OR a.estado=$1) AND ($2::bigint IS NULL OR a.solicitado_por=$2)";
 res.json(await readPage(req.query,q,{
  sql:`SELECT a.id,a.delta,a.motivo,a.estado,a.creada_en,a.decidida_en,p.sku,p.nombre producto,
   u.nombre solicitante,i.stock_fisico,i.stock_reservado
   FROM solicitud_ajuste_inventario a JOIN producto p ON p.id=a.producto_id
   JOIN usuario u ON u.id=a.solicitado_por LEFT JOIN inventario i ON i.producto_id=a.producto_id ${where}`,
  countSql:`SELECT COUNT(*) total FROM solicitud_ajuste_inventario a ${where}`,
  params:[estado,req.user.rol===R.STORE?req.user.id:null],order:'a.id DESC',
 }));
}));
app.patch('/api/inventario/ajustes/:id/decision',auth,roles(R.BOSS),wrap(async(req,res)=>{
 const id=posInt(req.params.id),estado=text(req.body.estado).toUpperCase();
 if(!id||!['APROBADA','RECHAZADA'].includes(estado))fail('Decisión inválida');
 const updated=await tx(async c=>{
  const {rows:[request]}=await c.query(`SELECT producto_id,delta,motivo,estado
   FROM solicitud_ajuste_inventario WHERE id=$1 FOR UPDATE`,[id]);
  if(!request)fail('Solicitud de ajuste no encontrada',404);
  if(request.estado!=='PENDIENTE')fail('La solicitud de ajuste ya fue decidida',409);
  const {producto_id,delta,motivo}=request;
  let movimientoId=null;
  if(estado==='APROBADA'){
   const {rows:[product]}=await c.query(stockSql,[producto_id]);
   if(!product)fail('El producto ya no está disponible para ajustar',409);
   const stock=product.stock_fisico+delta;
   if(stock<0)fail('El ajuste dejaría el stock físico bajo cero',409);
   if(stock<product.stock_reservado)fail('El ajuste afectaría unidades reservadas',409);
   if(stock>2147483647)fail('El ajuste supera el máximo de stock permitido',409);
   const {rowCount}=await c.query('UPDATE inventario SET stock_fisico=$1,actualizado_en=NOW() WHERE producto_id=$2',[stock,producto_id]);
   if(rowCount!==1)fail('No se pudo actualizar el stock del producto',409);
   const {rows:[movimiento]}=await c.query(`INSERT INTO movimiento_inventario(producto_id,usuario_id,tipo,cantidad,motivo)
    VALUES($1,$2,$3,$4,$5) RETURNING id`,[producto_id,req.user.id,delta>0?'AJUSTE_POSITIVO':'AJUSTE_NEGATIVO',Math.abs(delta),motivo]);
   movimientoId=movimiento.id;
  }
  const {rows:[decision]}=await c.query(`UPDATE solicitud_ajuste_inventario
   SET estado=$1,decidido_por=$2,movimiento_id=$3,decidida_en=NOW() WHERE id=$4
   RETURNING id,estado,decidida_en`,[estado,req.user.id,movimientoId,id]);
  return decision;
 });
 res.json(updated);
}));
app.get('/api/reposiciones',auth,roles(R.ADMIN,R.STORE,R.BOSS),wrap(async(req,res)=>{
 const estado=text(req.query.estado);
 if(estado && !['PENDIENTE','APROBADA','RECHAZADA','RECIBIDA'].includes(estado))fail('Estado de reposición inválido');
 res.json(await readPage(req.query,q,{sql:`SELECT s.id,s.estado,s.observaciones,s.creada_en,p.nombre proveedor,
  COALESCE(details.detalle,'') detalle
 FROM solicitud_reposicion s JOIN proveedor p ON p.id=s.proveedor_id
 LEFT JOIN LATERAL (SELECT STRING_AGG(pr.nombre||' ×'||d.cantidad,', ' ORDER BY pr.nombre) detalle
 FROM detalle_reposicion d JOIN producto pr ON pr.id=d.producto_id WHERE d.solicitud_id=s.id) details ON TRUE
 WHERE ($1='' OR s.estado::text=$1)`,countSql:`SELECT COUNT(*) FILTER(WHERE $1='' OR estado::text=$1) total,COUNT(*) FILTER(WHERE estado='PENDIENTE') pendientes,
 COUNT(*) FILTER(WHERE estado='APROBADA') aprobadas FROM solicitud_reposicion`,params:[estado],order:'s.id DESC'}));
}));
app.post('/api/reposiciones',auth,roles(R.STORE),wrap(async(req,res)=>{
 const proveedor=posInt(req.body.proveedor_id),items=validateItems(req.body.items),observaciones=text(req.body.observaciones);
 if(!proveedor)fail('Proveedor obligatorio');
 const out=await tx(async c=>{
  const {rowCount}=await c.query('SELECT id FROM proveedor WHERE id=$1',[proveedor]);if(!rowCount)fail('Proveedor no encontrado',404);
  const {rows:[s]}=await c.query('INSERT INTO solicitud_reposicion(proveedor_id,solicitado_por,observaciones) VALUES($1,$2,$3) RETURNING *',[proveedor,req.user.id,observaciones]);
  for(const [id,qty] of items){
   const {rows}=await c.query('SELECT proveedor_id FROM producto WHERE id=$1',[id]);
   if(!rows.length||Number(rows[0].proveedor_id)!==proveedor)fail(`Producto ${id} no pertenece al proveedor`,400);
   await c.query('INSERT INTO detalle_reposicion(solicitud_id,producto_id,cantidad) VALUES($1,$2,$3)',[s.id,id,qty]);
  }return s;
 });res.status(201).json(out);
}));
app.patch('/api/reposiciones/:id/decision',auth,roles(R.BOSS),wrap(async(req,res)=>{
 const id=posInt(req.params.id),decision=text(req.body.estado).toUpperCase(),obs=text(req.body.observaciones);
 if(!id||!['APROBADA','RECHAZADA'].includes(decision))fail('Decisión inválida');
 const {rows}=await q(`UPDATE solicitud_reposicion SET estado=$1,decidido_por=$2,decidida_en=NOW(),observaciones=concat_ws(E'\\n',NULLIF(observaciones,''),NULLIF($3,''))
 WHERE id=$4 AND estado='PENDIENTE' RETURNING *`,[decision,req.user.id,obs,id]);if(!rows.length)fail('Solicitud no encontrada o ya procesada',409);res.json(rows[0]);
}));
app.post('/api/reposiciones/:id/recepcion',auth,roles(R.STORE),wrap(async(req,res)=>{
 const id=posInt(req.params.id);if(!id)fail('Solicitud inválida');
 const out=await tx(async c=>{
  const {rows:[s]}=await c.query('SELECT * FROM solicitud_reposicion WHERE id=$1 FOR UPDATE',[id]);
  if(!s||s.estado!=='APROBADA')fail('Solo pueden recibirse solicitudes aprobadas',409);
  const {rows:items}=await c.query('SELECT producto_id,cantidad FROM detalle_reposicion WHERE solicitud_id=$1 ORDER BY producto_id',[id]);
  for(const d of items){
   await c.query('UPDATE inventario SET stock_fisico=stock_fisico+$1,actualizado_en=NOW() WHERE producto_id=$2',[d.cantidad,d.producto_id]);
   await c.query(`INSERT INTO movimiento_inventario(producto_id,usuario_id,tipo,cantidad,motivo) VALUES($1,$2,'RECEPCION',$3,$4)`,[d.producto_id,req.user.id,d.cantidad,`Recepción solicitud #${id}`]);
  }
  const {rows:[received]}=await c.query("UPDATE solicitud_reposicion SET estado='RECIBIDA',recibida_en=NOW() WHERE id=$1 RETURNING *",[id]);return received;
 });res.json(out);
}));
app.get('/api/proveedores',auth,roles(R.STORE),wrap(async(req,res)=>{
 const buscar=text(req.query.buscar).slice(0,150),where=`WHERE ($1='' OR nombre ILIKE '%'||$1||'%')`;
 res.json(await readPage(req.query,q,{sql:`SELECT id,nombre FROM proveedor ${where}`,countSql:`SELECT COUNT(*) total FROM proveedor ${where}`,params:[buscar],order:'id'}));
}));
app.get('/api/usuarios',auth,roles(R.ADMIN),wrap(async(req,res)=>{
 const buscar=text(req.query.buscar).slice(0,150),where=`WHERE ($1='' OR u.nombre ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%')`;
 res.json(await readPage(req.query,q,{sql:`SELECT u.id,u.nombre,u.email,u.activo,u.creado_en,r.nombre rol FROM usuario u JOIN rol r ON r.id=u.rol_id ${where}`,
 countSql:`SELECT COUNT(*) total FROM usuario u ${where}`,params:[buscar],order:'u.id'}));
}));
app.post('/api/usuarios',auth,roles(R.ADMIN),wrap(async(req,res)=>{
 const nombre=text(req.body.nombre),email=text(req.body.email).toLowerCase(),clave=text(req.body.clave),rol=text(req.body.rol);
 if(nombre.length<3||!/^\S+@\S+\.\S+$/.test(email)||clave.length<8||!Object.values(R).includes(rol))fail('Nombre, correo, contraseña (8+ caracteres) y rol válido son obligatorios');
 const hash=await bcrypt.hash(clave,12);
 try{const {rows}=await q(`INSERT INTO usuario(nombre,email,clave_hash,rol_id) VALUES($1,$2,$3,(SELECT id FROM rol WHERE nombre=$4)) RETURNING id,nombre,email`,[nombre,email,hash,rol]);res.status(201).json(rows[0]);}
 catch(e){if(e.code==='23505')fail('Correo ya registrado',409);throw e;}
}));
app.patch('/api/usuarios/:id/rol',auth,roles(R.ADMIN),wrap(async(req,res)=>{
 const id=posInt(req.params.id),rol=text(req.body.rol);
 if(!id||!Object.values(R).includes(rol))fail('Usuario o rol inválido');
 if(String(id)===String(req.user.id)&&rol!==R.ADMIN)fail('No puedes quitarte tu propio rol de administrador',409);
 const {rows}=await q(`UPDATE usuario SET rol_id=(SELECT id FROM rol WHERE nombre=$1) WHERE id=$2 AND activo
 RETURNING id,nombre,email,activo`,[rol,id]);
 if(!rows.length)fail('Usuario no encontrado o inactivo',404);
 res.json({usuario:{...rows[0],rol},message:'Rol actualizado correctamente'});
}));
const setUserAccess = activo => wrap(async(req,res)=>{
 const id=posInt(req.params.id);
 if(!id)fail('Usuario inválido');
 if(!activo&&String(id)===String(req.user.id))fail('No puedes desactivar tu propia cuenta de administrador',409);
 const {rows}=await q('UPDATE usuario SET activo=$1 WHERE id=$2 RETURNING id,nombre,email,activo',[activo,id]);
 if(!rows.length)fail('Usuario no encontrado',404);
 res.json({usuario:rows[0],message:activo?'Cuenta activada.':'Cuenta desactivada. Se conserva su historial.'});
});
app.delete('/api/usuarios/:id',auth,roles(R.ADMIN),setUserAccess(false));
app.patch('/api/usuarios/:id/activar',auth,roles(R.ADMIN),setUserAccess(true));
// Serve the compiled store and API on the same origin.
const frontendDir=[new URL('./public/',import.meta.url),new URL('../frontend/dist/',import.meta.url)]
 .map(url=>fileURLToPath(url)).find(directory=>existsSync(directory+'index.html'));
if(frontendDir){
 app.use(express.static(frontendDir,{maxAge:'1h',setHeaders(res,path){
  if(path.endsWith('index.html'))res.setHeader('Cache-Control','no-cache');
  else if(/[\\/]assets[\\/]/.test(path))res.setHeader('Cache-Control','public, max-age=31536000, immutable');
 }}));
 app.get('*',(req,res,next)=>{
  if(req.path==='/api'||req.path.startsWith('/api/'))return next();
  if(!req.accepts('html')||/\.[a-z0-9]+$/i.test(req.path))return next();
  res.set('Cache-Control','no-cache').sendFile(frontendDir+'index.html');
 });
}
app.use((_req,_res,next)=>next(new Problem('Ruta no encontrada',404)));
app.use((err,_req,res,_next)=>{
 if(err.code==='23514'||err.code==='23503'||err.code==='22P02')return res.status(400).json({error:'Datos inválidos o referencia inexistente'});
 if(!err.status)console.error('Error backend:',err);
 res.status(err.status||500).json({error:err.status?err.message:'Error interno del servidor'});
});

return app;
}
