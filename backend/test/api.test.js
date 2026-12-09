import {test} from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {createApp} from '../app.js';

const secret='test-secret-only-for-local-validation-2026';
const result=(rows=[])=>({rows,rowCount:rows.length});
async function fixture(t,{rol='CLIENTE',active=true,handle=()=>result()}={}){
 const calls=[];
 const db={async query(sql,args=[]){calls.push({sql,args});
  if(sql.includes('WHERE u.id=$1 AND u.activo'))return result(active?[{id:1,nombre:'Prueba',rol}]:[]);
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return result();
  return handle(sql,args);
 },release(){calls.push({sql:'RELEASE'});}};
 db.connect=async()=>db;
 const server=createApp(db,secret).listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const token=jwt.sign({id:1,rol},secret);
 return {calls,async request(path,{method='POST',body,auth=true,raw}={}){
  const res=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${token}`}:{})},body:raw??(body===undefined?undefined:JSON.stringify(body))});
  return {status:res.status,data:await res.json()};
 }};
}
for(const [label,items] of Object.entries({empty:[],missing:null,nullEntry:[null],booleanId:[{producto_id:true,cantidad:1}],arrayId:[{producto_id:[1],cantidad:1}],zero:[{producto_id:1,cantidad:0}],negative:[{producto_id:1,cantidad:-1}],fraction:[{producto_id:1,cantidad:1.5}],tooMany:[{producto_id:1,cantidad:101}],duplicateLimit:[{producto_id:1,cantidad:60},{producto_id:1,cantidad:60}],tooManyLines:Array.from({length:51},()=>({producto_id:1,cantidad:1}))})){
 test(`rechaza carrito inválido: ${label}`,async t=>{const f=await fixture(t);assert.equal((await f.request('/pedidos/online',{body:{items}})).status,400);assert.ok(!f.calls.some(x=>x.sql==='BEGIN'));});
}
test('catálogo público sin sesión',async t=>{const f=await fixture(t,{handle:()=>result([{id:1,nombre:'Notebook'}])});assert.equal((await f.request('/productos',{method:'GET',auth:false})).status,200);});
test('pedido sin sesión es 401',async t=>{const f=await fixture(t);assert.equal((await f.request('/pedidos/online',{auth:false,body:{}})).status,401);});
test('domicilio valida los datos antes de reservar y guarda una dirección normalizada',async t=>{
 const f=await fixture(t,{handle:(sql,args)=>{
  if(sql.includes('FOR UPDATE OF i'))return result([{id:1,nombre:'Notebook',stock_fisico:10,stock_reservado:0,precio:500}]);
  if(sql.startsWith('INSERT INTO venta'))return result([{id:10,tipo_entrega:args[5],datos_entrega:args[6]}]);
  return result();
 }});
 const pedido={items:[{producto_id:1,cantidad:2}],tipo_entrega:'DOMICILIO'};
 const address={destinatario:'  Ana Pérez  ',telefono:'+56 9 1234 5678',direccion:'Av. Prueba 123',comuna:'Antofagasta',region:'Antofagasta'};
 for(const datos_entrega of [undefined,{...address,direccion:'  '},{...address,telefono:'anexo'}]){
  assert.equal((await f.request('/pedidos/online',{body:{...pedido,datos_entrega}})).status,400);
 }
 assert.ok(!f.calls.some(call=>call.sql==='BEGIN'));
 const accepted=await f.request('/pedidos/online',{body:{...pedido,datos_entrega:{...address,referencia:' Depto. 2 '}}});
 assert.equal(accepted.status,201);
 assert.deepEqual(accepted.data.datos_entrega,{...address,destinatario:'Ana Pérez',referencia:'Depto. 2'});
});
test('cuenta desactivada invalida un token existente',async t=>{const f=await fixture(t,{active:false});assert.equal((await f.request('/pedidos/mios',{method:'GET'})).status,401);});
test('permisos actuales prevalecen sobre el rol del token',async t=>{const f=await fixture(t,{rol:'CLIENTE'});assert.equal((await f.request('/usuarios',{method:'GET'})).status,403);});
test('Administración supervisa y gestiona cuentas sin ejecutar operaciones de otros perfiles',async t=>{
 const f=await fixture(t,{rol:'ADMINISTRADOR'});
 for(const [path,method] of [
  ['/ventas/presencial','POST'], ['/pedidos/online','POST'], ['/pedidos/1/estado','PATCH'],
  ['/inventario/ajuste','POST'], ['/reposiciones','POST'], ['/reposiciones/1/decision','PATCH'], ['/reposiciones/1/recepcion','POST']
 ]){
  assert.equal((await f.request(path,{method,body:{}})).status,403,path);
 }
 assert.ok(!f.calls.some(call=>call.sql==='BEGIN'));
});
test('Vendedor consulta el catálogo y la reserva online corresponde al Cliente',async t=>{
 const f=await fixture(t,{rol:'VENDEDOR',handle:sql=>sql.startsWith('SELECT COUNT(*)')?result([{total:0}]):result()});
 assert.equal((await f.request('/productos',{method:'GET'})).status,200);
 assert.equal((await f.request('/pedidos/online',{body:{items:[{producto_id:1,cantidad:1}]}})).status,403);
 assert.equal((await f.request('/pedidos',{method:'GET'})).status,403);
 assert.equal((await f.request('/pedidos/mios',{method:'GET'})).status,403);
 assert.equal((await f.request('/inventario',{method:'GET'})).status,403);
 assert.ok(!f.calls.some(call=>call.sql==='BEGIN'));
});
test('Mis ventas se limita a ventas presenciales de la cuenta autenticada',async t=>{
 const f=await fixture(t,{rol:'VENDEDOR',handle:sql=>sql.startsWith('SELECT COUNT(*)')?result([{total:1}]):result([{id:17,total:1000}])});
 const history=await f.request('/ventas/mias?usuario_id=42&page=1&pageSize=5',{method:'GET'});
 assert.equal(history.status,200);
 assert.deepEqual(history.data.items,[{id:17,total:1000}]);
 const [sales,count]=f.calls.filter(call=>call.sql.includes('FROM venta'));
 for(const query of [sales,count])assert.match(query.sql,/WHERE usuario_id=\$1 AND canal='PRESENCIAL'/);
 assert.deepEqual(sales.args,[1,5,0]);
 assert.deepEqual(count.args,[1]);
 const client=await fixture(t,{rol:'CLIENTE'});
 assert.equal((await client.request('/ventas/mias',{method:'GET'})).status,403);
});
test('Jefatura consulta indicadores y reposiciones con permisos de supervisión',async t=>{
 const f=await fixture(t,{rol:'JEFATURA',handle:()=>result([{total:0}])});
 assert.equal((await f.request('/indicadores',{method:'GET'})).status,200);
 assert.equal((await f.request('/reposiciones',{method:'GET'})).status,200);
 for(const endpoint of ['/pedidos','/inventario','/movimientos','/usuarios']){
  assert.equal((await f.request(endpoint,{method:'GET'})).status,403,endpoint);
 }
});
test('El detalle de ventas filtra por número, canal y SKU y se limita a Jefatura',async t=>{
 const item={id:17,venta_id:12,canal:'ONLINE',sku:'PFA001',cantidad:2,precio_unitario:1000,subtotal:2000};
 const f=await fixture(t,{rol:'JEFATURA',handle:sql=>sql.startsWith('SELECT COUNT(*)')?result([{total:2}]):result([item])});
 const path='/ventas/detalle?canal=ONLINE&buscar=PFA001&venta_id=%2312&page=2&pageSize=1';
 const report=await f.request(path,{method:'GET'});
 assert.equal(report.status,200);
 assert.deepEqual(report.data.items,[item]);
 assert.equal(report.data.totalPages,2);
 const [lines,count]=f.calls.filter(call=>call.sql.includes('FROM venta v'));
 for(const query of [lines,count]){
  assert.match(query.sql,/v.estado IN \('CONFIRMADA','ENTREGADA'\)/);
  assert.match(query.sql,/v.id=\$3/);
 }
 assert.deepEqual(lines.args,['ONLINE','PFA001','12',1,1]);
 assert.deepEqual(count.args,['ONLINE','PFA001','12']);
 for(const id of ['0','-1','12.5','abc','9223372036854775808']){
  assert.equal((await f.request('/ventas/detalle?venta_id='+id,{method:'GET'})).status,400,id);
 }
 assert.equal((await f.request('/ventas/detalle?canal=OTRO',{method:'GET'})).status,400);
 assert.equal((await f.request(path,{method:'GET',auth:false})).status,401);
 for(const rol of ['ADMINISTRADOR','BODEGA','CLIENTE','VENDEDOR']){
  const other=await fixture(t,{rol});
  assert.equal((await other.request(path,{method:'GET'})).status,403,rol);
 }
});
for(const [rol,path,body] of [['CLIENTE','/inventario/ajuste',{}],['BODEGA','/reposiciones/1/decision',{estado:'APROBADA'}],['JEFATURA','/reposiciones/1/recepcion',{}],['VENDEDOR','/pedidos/1/estado',{estado:'PREPARANDO'}],['VENDEDOR','/pedidos/1/estado',{estado:'LISTO'}]]){
 test(`${rol} no puede ejecutar ${path} ${body.estado||''}`,async t=>{const f=await fixture(t,{rol});assert.equal((await f.request(path,{method:path.includes('decision')||path.includes('estado')?'PATCH':'POST',body})).status,403);});
}
test('login vacío y JSON mal formado devuelven 400',async t=>{const f=await fixture(t);assert.equal((await f.request('/auth/login',{body:{}})).status,400);assert.equal((await f.request('/auth/login',{raw:'{'})).status,400);});
test('login rechaza contraseña errónea o cuenta inactiva',async t=>{const hash=await bcrypt.hash('Correcta123',4);const f=await fixture(t,{handle:()=>result([{id:1,activo:true,clave_hash:hash}])});assert.equal((await f.request('/auth/login',{body:{email:'a@b.cl',clave:'incorrecta'}})).status,401);});
test('stock insuficiente y producto inexistente revierten la transacción',async t=>{
 for(const rows of [[],[{id:1,nombre:'Notebook',stock_fisico:2,stock_reservado:2,precio:100}]]){
  const f=await fixture(t,{handle:()=>result(rows)});assert.equal((await f.request('/pedidos/online',{body:{items:[{producto_id:1,cantidad:1}]}})).status,rows.length?409:404);
  assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));assert.ok(!f.calls.some(x=>x.sql.startsWith('INSERT')));
 }
});
for(const canal of ['ONLINE','PRESENCIAL'])test(`${canal}: precio del servidor, duplicados agrupados y stock correcto`,async t=>{
 const f=await fixture(t,{rol:canal==='ONLINE'?'CLIENTE':'VENDEDOR',handle:(sql,args)=>{
  if(sql.includes('FOR UPDATE OF i'))return result([{id:1,nombre:'Notebook',stock_fisico:10,stock_reservado:2,precio:500}]);
  if(sql.startsWith('INSERT INTO venta'))return result([{id:10,total:args[4]}]);return result();
 }});
 const res=await f.request(canal==='ONLINE'?'/pedidos/online':'/ventas/presencial',{body:{items:[{producto_id:1,cantidad:1,precio:1},{producto_id:1,cantidad:2}],metodo_pago:'EFECTIVO'}});
 assert.equal(res.status,201);assert.equal(res.data.total,1500);assert.equal(res.data.items.length,1);
 assert.ok(f.calls.some(x=>x.sql.startsWith(`UPDATE inventario SET ${canal==='ONLINE'?'stock_reservado=stock_reservado+':'stock_fisico=stock_fisico-'}`)&&x.args[0]===3));
 assert.ok(f.calls.some(x=>x.sql==='COMMIT'));
});
test('error al guardar detalle revierte venta y stock',async t=>{const f=await fixture(t,{handle:sql=>{
 if(sql.includes('FOR UPDATE OF i'))return result([{id:1,nombre:'Notebook',stock_fisico:10,stock_reservado:0,precio:100}]);
 if(sql.startsWith('INSERT INTO venta'))return result([{id:1}]);
 if(sql.startsWith('INSERT INTO detalle_venta'))throw Object.assign(new Error('Referencia inválida'),{code:'23503'});return result();
 }});assert.equal((await f.request('/pedidos/online',{body:{items:[{producto_id:1,cantidad:1}]}})).status,400);assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));assert.ok(!f.calls.some(x=>x.sql==='COMMIT'));});
test('impide saltar de pendiente a entregada',async t=>{const f=await fixture(t,{rol:'BODEGA',handle:()=>result([{id:1,estado:'PENDIENTE',canal:'ONLINE'}])});assert.equal((await f.request('/pedidos/1/estado',{method:'PATCH',body:{estado:'ENTREGADA'}})).status,409);});
for(const estado of ['ENTREGADA','CANCELADA'])test(`${estado}: reserva inconsistente revierte y no registra movimiento`,async t=>{
 const f=await fixture(t,{rol:'BODEGA',handle:sql=>{
  if(sql.includes('SELECT id,estado,canal'))return result([{id:1,estado:'LISTO',canal:'ONLINE'}]);
  if(sql.includes('FROM detalle_venta'))return result([{producto_id:1,cantidad:2}]);return result();
 }});assert.equal((await f.request('/pedidos/1/estado',{method:'PATCH',body:{estado}})).status,409);assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));assert.ok(!f.calls.some(x=>x.sql.startsWith('INSERT INTO movimiento')));
});
test('Bodega registra una solicitud pendiente sin actualizar inventario',async t=>{
 const request={id:9,producto_id:1,delta:-2,motivo:'Conteo físico',estado:'PENDIENTE'};
 const f=await fixture(t,{rol:'BODEGA',handle:(sql,args)=>{
  assert.match(sql,/INSERT INTO solicitud_ajuste_inventario/);
  assert.deepEqual(args,[1,1,-2,'Conteo físico']);
  return result([request]);
 }});
 const response=await f.request('/inventario/ajuste',{body:{producto_id:1,delta:-2,motivo:' Conteo físico '}});
 assert.deepEqual(response,{status:201,data:request});
 assert.ok(!f.calls.some(call=>/UPDATE inventario|INSERT INTO movimiento_inventario/.test(call.sql)));
 assert.equal((await f.request('/inventario/ajustes/9/decision',{method:'PATCH',body:{estado:'APROBADA'}})).status,403);
});
test('ajuste rechaza booleanos',async t=>{const f=await fixture(t,{rol:'BODEGA'});assert.equal((await f.request('/inventario/ajuste',{body:{producto_id:1,delta:true,motivo:'Conteo físico'}})).status,400);});
for(const [estado,reserved,existing,expected] of [
 ['APROBADA',2,'PENDIENTE',200], ['APROBADA',4,'PENDIENTE',409],
 ['APROBADA',2,'APROBADA',409], ['RECHAZADA',2,'PENDIENTE',200],
])test(`${estado} con ${reserved} reservadas y solicitud ${existing} devuelve ${expected}`,async t=>{
 const f=await fixture(t,{rol:'JEFATURA',handle:(sql,args)=>{
  if(sql.includes('FROM solicitud_ajuste_inventario')&&sql.includes('FOR UPDATE'))return result([{producto_id:1,delta:-2,motivo:'Conteo físico',estado:existing}]);
  if(sql.includes('FOR UPDATE OF i'))return result([{stock_fisico:5,stock_reservado:reserved}]);
  if(sql.startsWith('UPDATE inventario')){assert.deepEqual(args,[3,1]);return {rowCount:1};}
  if(sql.startsWith('INSERT INTO movimiento_inventario')){
   assert.deepEqual(args,[1,1,'AJUSTE_NEGATIVO',2,'Conteo físico']);
   return result([{id:10}]);
  }
  if(sql.startsWith('UPDATE solicitud_ajuste_inventario')){
   assert.deepEqual(args,[estado,1,estado==='APROBADA'?10:null,9]);
   return result([{id:9,estado}]);
  }
  return result();
 }});
 const response=await f.request('/inventario/ajustes/9/decision',{method:'PATCH',body:{estado}});
 assert.equal(response.status,expected);
 assert.equal(f.calls.some(call=>call.sql.startsWith('UPDATE inventario')),expected===200&&estado==='APROBADA');
 assert.equal(f.calls.some(call=>call.sql.startsWith('INSERT INTO movimiento_inventario')),expected===200&&estado==='APROBADA');
 assert.ok(f.calls.some(call=>call.sql===(expected===200?'COMMIT':'ROLLBACK')));
});
test('Bodega ve sus solicitudes y Jefatura puede ver las de todos los solicitantes',async t=>{
 for(const rol of ['BODEGA','JEFATURA']){
  const f=await fixture(t,{rol,handle:sql=>sql.startsWith('SELECT COUNT(*)')?result([{total:0}]):result()});
  assert.equal((await f.request('/inventario/ajustes?estado=PENDIENTE',{method:'GET'})).status,200);
  const queries=f.calls.filter(call=>call.sql.includes('FROM solicitud_ajuste_inventario'));
  assert.equal(queries.length,2);
  for(const call of queries){
   assert.match(call.sql,/a\.solicitado_por=\$2/);
   assert.deepEqual(call.args.slice(0,2),['PENDIENTE',rol==='BODEGA'?1:null]);
  }
 }
});
test('recepción rechazada o ya recibida no aumenta stock',async t=>{for(const estado of ['RECHAZADA','RECIBIDA','PENDIENTE']){const f=await fixture(t,{rol:'BODEGA',handle:()=>result([{estado}])});assert.equal((await f.request('/reposiciones/1/recepcion',{body:{}})).status,409);assert.ok(!f.calls.some(x=>x.sql.startsWith('UPDATE inventario')));}});
test('reposición de producto de otro proveedor revierte',async t=>{const f=await fixture(t,{rol:'BODEGA',handle:sql=>sql.startsWith('SELECT id FROM proveedor')?result([{id:1}]):sql.startsWith('INSERT INTO solicitud')?result([{id:1}]):result([{proveedor_id:2}])});assert.equal((await f.request('/reposiciones',{body:{proveedor_id:1,items:[{producto_id:1,cantidad:1}]}})).status,400);assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));});
