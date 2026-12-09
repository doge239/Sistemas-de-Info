// Prueba en Chrome/Chromium contra el build local y una API simulada.
// Usa respuestas simuladas de la API. Ejecutar después de npm run build.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';

const browser=process.env.CHROME_BIN||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let n=0;n<100;n++){const value=await fn();if(value)return value;await sleep(100);}throw Error('La condición no se cumplió en 10 segundos');}

test('catálogo público, login opcional, carrito y permisos de navegación',{skip:!browser,timeout:45000},async t=>{
 assert.ok(existsSync('dist/index.html'),'Ejecuta npm run build antes de esta prueba');
 let role='CLIENTE',failLogin=false,expireOrder=false,orders=0,sale,order,adjustment;
 const restockReason='Stock bajo para los pedidos de esta semana.';
 const user=()=>({id:1,nombre:'Cliente Prueba',email:'cliente@demo.test',rol:role});
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')){
   let data=[],status=200;
   if(url.pathname==='/api/productos'){
    const items=Array.from({length:10},(_,i)=>({id:String(i+1),sku:'TEST'+i,nombre:i===0?'Notebook de prueba':'Producto adicional '+i,categoria:'Notebooks',precio:1000,disponible:10,estado:'En stock'}));
    data={items,total:20,page:1,pageSize:10,totalPages:2};
   }
   else if(url.pathname==='/api/indicadores')data={stock:{},ventas:{},pedidos:{},reposiciones:{},semanal:[]};
   else if(url.pathname==='/api/ventas/detalle'){
    const canal=url.searchParams.get('canal');
    const numero=url.searchParams.get('venta_id')?.replace(/^#/,'');
    const items=[
     {id:1,venta_id:123,canal:'ONLINE',sku:'TEST0',nombre:'Notebook de prueba',cantidad:2,precio_unitario:1000,subtotal:2000},
     {id:3,venta_id:123,canal:'ONLINE',sku:'TEST2',nombre:'Cable de prueba',cantidad:1,precio_unitario:500,subtotal:500},
     {id:2,venta_id:124,canal:'PRESENCIAL',sku:'TEST1',nombre:'Producto en mostrador',cantidad:1,precio_unitario:500,subtotal:500},
    ].filter(item=>(!canal||item.canal===canal)&&(!numero||String(item.venta_id)===numero))
     .map(item=>({...item,creado_en:'2026-12-07T12:30:00Z'}));
    data={items,total:items.length,page:1,pageSize:10,totalPages:1};
   }
   else if(url.pathname==='/api/inventario/ajuste'){
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    adjustment={...JSON.parse(Buffer.concat(chunks).toString()),id:38,estado:'PENDIENTE',producto:'Notebook de prueba',sku:'TEST0',stock_fisico:10,stock_reservado:2,solicitante:'Bodega',creada_en:'2026-12-07T12:30:00Z'};
    data=adjustment;status=201;
   }
   else if(url.pathname==='/api/inventario/ajustes'){
    const state=url.searchParams.get('estado');
    const items=adjustment&&(!state||state===adjustment.estado)?[adjustment]:[];
    data={items,total:items.length,page:1,pageSize:10,totalPages:1};
   }
   else if(url.pathname==='/api/inventario/ajustes/38/decision'&&req.method==='PATCH'){
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    Object.assign(adjustment,JSON.parse(Buffer.concat(chunks).toString()));
    data=adjustment;
   }
   else if(url.pathname==='/api/reposiciones'){
    const items=[restockReason,null].map((observaciones,index)=>({id:index+1,estado:'PENDIENTE',proveedor:'Proveedor de prueba',detalle:'Notebook de prueba ×10',creada_en:'2026-12-07T12:30:00Z',observaciones}));
    data={items,total:items.length,page:1,pageSize:10,totalPages:1,summary:{pendientes:items.length}};
   }
   else if(['/api/pedidos/mios','/api/usuarios','/api/inventario','/api/movimientos'].includes(url.pathname))data={items:[],total:0,page:1,pageSize:10,totalPages:1,summary:{}};
   else if(url.pathname==='/api/auth/login'){if(failLogin){status=401;data={error:'Credenciales incorrectas'};}else data={token:'valid',usuario:user()};}
   else if(url.pathname==='/api/auth/me'){if(req.headers.authorization!=='Bearer valid'){status=401;data={error:'Sesión vencida'};}else data=user();}
   else if(url.pathname==='/api/pedidos/online'){
    if(expireOrder){status=401;data={error:'Sesión vencida'};}
    else {
     const chunks=[];
     for await(const chunk of req)chunks.push(chunk);
     order=JSON.parse(Buffer.concat(chunks).toString());
     orders++;data={id:123,total:1000};status=201;
    }
   }
   else if(url.pathname==='/api/pedidos')data={items:[{
    id:123,cliente:'Cliente Prueba',estado:'PREPARANDO',creado_en:'2026-12-07T12:30:00Z',total:1000,
    tipo_entrega:order.tipo_entrega,datos_entrega:order.datos_entrega,productos:[{id:1,nombre:'Notebook de prueba',sku:'TEST0',cantidad:1}],
   }],total:1,page:1,pageSize:10,totalPages:1};
   else if(url.pathname==='/api/ventas/presencial'){
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    sale=JSON.parse(Buffer.concat(chunks).toString());
    data={id:124,total:1000};status=201;
   }
   else if(url.pathname==='/api/ventas/mias')data={items:sale?[{id:124,creado_en:'2026-12-07T12:30:00Z',metodo_pago:sale.metodo_pago,total:1000}]:[],total:sale?1:0,page:1,pageSize:10,totalPages:1};
   res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));return;
  }
  const path=resolve('dist','.'+decodeURIComponent(url.pathname));
  if(!path.startsWith(resolve('dist')+'/')&&!path.startsWith(resolve('dist')+'\\')&&path!==resolve('dist')){res.writeHead(403);res.end();return;}
  const file=existsSync(path)&&extname(path)?path:resolve('dist/index.html');
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>{server.close(r);server.closeAllConnections();}));
 const profile=mkdtempSync(join(tmpdir(),'pcfactory-access-'));
 const proc=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
 proc.on('error',()=>{});
 t.after(async()=>{proc.kill();await sleep(500);assert.ok(resolve(profile).startsWith(resolve(tmpdir())+sep));try{rmSync(profile,{recursive:true,force:true});}catch{/* El navegador puede tardar en liberar su perfil temporal. */}});
 const portFile=join(profile,'DevToolsActivePort');
 await until(()=>existsSync(portFile));
 const port=readFileSync(portFile,'utf8').split('\n')[0];
 const targets=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
 const ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 t.after(()=>ws.close());
 let id=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.method==='Runtime.exceptionThrown')errors.push(data.params.exceptionDetails.text);if(data.id){const p=pending.get(data.id);pending.delete(data.id);data.error?p.reject(Error(data.error.message)):p.resolve(data.result);}});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const click=async selector=>{
  const query=`document.querySelector(${JSON.stringify(selector)})`;
  await until(()=>evaluate(`Boolean(${query})`));
  await evaluate(`${query}.click()`);
 };
 const submitLogin=()=>evaluate(`(() => {
  const form=document.querySelector('.login-card');
  form.querySelector('input[type=email]').value='cliente@demo.test';
  form.querySelector('input[type=password]').value='Demo2026!';
  for(const input of form.querySelectorAll('input')){
   input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  form.requestSubmit();
 })()`);
 const text=()=>evaluate('document.body.innerText');
 const open=()=>send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
 await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1100,height:750,deviceScaleFactor:1,mobile:false});
 await open();
 await until(async()=>(await text()).includes('Notebook de prueba'));
 assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"),false);
 assert.equal(await evaluate("Boolean(document.querySelector('[aria-label=\"Usuarios y roles\"]'))"),false);
 await click('.product-card .btn');
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 assert.equal(await evaluate("document.querySelector('.product-quantity input').value"),'1');
 assert.equal(await evaluate("document.querySelectorAll('#carrito').length"),1);
 assert.equal(await evaluate("document.querySelector('.header-cart span').textContent"),'1');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Sin desplazamiento horizontal en móvil');
 await send('Emulation.setDeviceMetricsOverride',{width:1100,height:750,deviceScaleFactor:1,mobile:false});
 await click('.checkout-button');
 await until(()=>evaluate("Boolean(document.querySelector('dialog[open]'))"));
 assert.equal(orders,0,'El invitado no debe enviar pedidos');
 await click('.login-close');
 await until(()=>evaluate("!document.querySelector('dialog')"));
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 await click('.store-header .account-button');
 failLogin=true;
 await submitLogin();
 await until(async()=>(await text()).includes('Credenciales incorrectas'));
 assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"),true);
 failLogin=false;
 await submitLogin();
 await until(()=>evaluate("!document.querySelector('dialog')"));
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 assert.equal(orders,0,'Entrar no confirma el pedido automáticamente');
 await click('.store-header .account-button');
 await until(()=>evaluate("document.querySelector('main .page-title h1')?.textContent==='Mis pedidos'"));
 await click('.store-brand');
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 expireOrder=true;
 await click('.checkout-button');
 await until(()=>evaluate("Boolean(document.querySelector('dialog[open]'))"));
 assert.equal(await evaluate("localStorage.getItem('pcf_token')"),null);
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 assert.equal(orders,0);
 expireOrder=false;
 await submitLogin();
 await until(()=>evaluate("!document.querySelector('dialog')"));
 await click('.checkout-button');
 await until(async()=>(await text()).includes('Pedido para retiro confirmado'));
 assert.equal(orders,1);
 assert.equal(order.datos_entrega,undefined);
 assert.equal(await evaluate("document.querySelectorAll('.cart-row').length"),0);
 await click('.product-card .btn');
 await click('input[value="DOMICILIO"]');
 assert.equal(await evaluate("document.querySelectorAll('.delivery-address input:required').length"),5);
 await click('.checkout-button');
 assert.equal(orders,1);
 const address={destinatario:'Cliente Prueba',telefono:'+56 9 1234 5678',direccion:'Av. Prueba 123',comuna:'Antofagasta',region:'Antofagasta'};
 await evaluate(`(() => {
  const setValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  for(const [name,value] of Object.entries(${JSON.stringify(address)})){
   const input=document.querySelector('.delivery-address input[name="'+name+'"]');
   setValue.call(input,value);
   input.dispatchEvent(new Event('input',{bubbles:true}));
  }
 })()`);
 await click('.checkout-button');
 await until(async()=>(await text()).includes('Pedido con envío a domicilio confirmado'));
 assert.equal(orders,2);
 assert.deepEqual(order.datos_entrega,address);
 assert.equal(await evaluate("document.querySelectorAll('.cart-row').length"),0);
 await click('.product-card .btn');
 await click('.logout-button');
 assert.equal(await evaluate("document.querySelector('.cart-row .qty b').textContent"),'1');
 role='ADMINISTRADOR';
 await click('.store-header .account-button');
 await submitLogin();
 await until(async()=>(await text()).includes('Usuarios y roles'));
 assert.equal(await evaluate(`Boolean(document.querySelector('[aria-label="Registrar pedido"]'))`),false);
 assert.equal(await evaluate(`Boolean(document.querySelector('[aria-label="Venta presencial"]'))`),false);
 await click('.workspace-logout');
 role='BODEGA';
 await click('.store-header .account-button');
 await submitLogin();
 await until(()=>evaluate(`Boolean(document.querySelector('select[aria-label="Seleccionar producto"] option[value="1"]'))`));
 await evaluate(`(() => {
  const select=document.querySelector('select[aria-label="Seleccionar producto"]');
  select.value='1';
  select.dispatchEvent(new Event('change',{bubbles:true}));
  const setValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  for(const [name,value] of [['delta','-2'],['motivo','Conteo físico de prueba']]){
   const input=document.querySelector('input[name="'+name+'"]');
   setValue.call(input,value);
   input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  select.closest('form').requestSubmit();
 })()`);
 await until(async()=>(await text()).includes('Solicitud de ajuste #38 enviada a Jefatura'));
 assert.equal(adjustment.delta,-2);
 assert.equal(adjustment.estado,'PENDIENTE');
 await click('[aria-label="Ajustes de inventario"]');
 await until(async()=>(await text()).includes('Conteo físico de prueba'));
 assert.equal(await evaluate("Boolean(document.querySelector('tbody .row-actions'))"),false);
 await click('[aria-label="Preparación y entregas"]');
 await until(()=>evaluate("Boolean(document.querySelector('.order-products'))"));
 assert.equal(await evaluate("document.querySelector('.order-products strong').textContent"),'1 × Notebook de prueba');
 assert.equal(await evaluate("document.querySelector('.order-products small').textContent"),'SKU TEST0');
 await click('.delivery-details summary');
 assert.ok((await text()).includes(address.direccion));
 await click('.workspace-logout');
 role='VENDEDOR';
 await click('.store-header .account-button');
 await submitLogin();
 await until(()=>evaluate(`Boolean(document.querySelector('.storefront[data-role="VENDEDOR"] .product-card'))`));
 assert.equal(await evaluate(`Boolean(document.querySelector('.store-hero') && document.querySelector('.store-search'))`),true);
 assert.equal(await evaluate(`Boolean(document.querySelector('.featured-categories') && document.querySelector('.categories-toggle'))`),true);
 assert.equal(await evaluate(`Boolean(document.querySelector('.workspace-shell') || document.querySelector('.delivery-options'))`),false);
 assert.equal(await evaluate(`document.querySelector('.cart-row')`),null);
 await click('.product-card button[aria-label="Agregar Notebook de prueba"]');
 const paymentSelector='select[name="metodo_pago"]';
 await evaluate(`document.querySelector(${JSON.stringify(paymentSelector)}).focus()`);
 const pressKey=async(key,code,windowsVirtualKeyCode)=>{
  const params={key,code,windowsVirtualKeyCode};
  await send('Input.dispatchKeyEvent',{...params,type:'keyDown',...(code==='Space'?{text:' '}: {})});
  await send('Input.dispatchKeyEvent',{...params,type:'keyUp'});
 };
 if(await evaluate("CSS.supports('appearance: base-select')")){
  await pressKey(' ','Space',32);
  await until(()=>evaluate("Boolean(document.querySelector('.payment-field select:open'))"));
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.payment-field select'),'::picker(select)').borderRadius"),'12px');
  await pressKey('Escape','Escape',27);
  await until(()=>evaluate("!document.querySelector('.payment-field select:open')"));
  await pressKey(' ','Space',32);
  await until(()=>evaluate("Boolean(document.querySelector('.payment-field select:open'))"));
  await pressKey('ArrowDown','ArrowDown',40);
  await pressKey('Enter','Enter',13);
 } else {
  await pressKey('ArrowDown','ArrowDown',40);
 }
 assert.equal(await evaluate(`document.querySelector(${JSON.stringify(paymentSelector)}).value`),'TARJETA');
 await click('.checkout-button');
 await until(async()=>(await text()).includes('Venta confirmada'));
 assert.deepEqual(sale,{items:[{producto_id:'1',cantidad:1}],metodo_pago:'TARJETA'});
 assert.equal(orders,2);
 await click('.store-header .account-button');
 await until(async()=>(await text()).includes('Venta #124'));
 assert.equal(await evaluate(`document.querySelector('.store-history-summary').textContent`),'Medio de pago · Tarjeta');
 await click('.store-history-title button');
 assert.equal(await evaluate(`document.querySelector('#productos').parentElement.hidden`),false);
 await click('.logout-button');
 role='JEFATURA';
 await click('.store-header .account-button');
 await submitLogin();
 await until(async()=>(await text()).includes('Indicadores e informes'));
 assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('.sidebar .nav-link'),button=>button.getAttribute('aria-label'))`),['Indicadores e informes','Detalle de ventas','Decisiones de reposición','Ajustes de inventario']);
 await until(()=>evaluate("Boolean(document.querySelector('.branch-detail .workspace-action'))"));
 await click('.branch-detail .workspace-action');
 await until(async()=>(await text()).includes('Producto en mostrador'));
 assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('tbody tr:first-child td'),cell=>cell.textContent).slice(2)"),['Online','Notebook de pruebaTEST0','2','$ 1.000','$ 2.000']);
 await evaluate('document.querySelector(\'[aria-label="Buscar por número de venta"]\').focus()');
 await send('Input.insertText',{text:'#123'});
 await until(()=>evaluate("document.querySelectorAll('tbody tr').length === 2 && Array.from(document.querySelectorAll('tbody tr')).every(row=>row.cells[0].textContent==='#123')"));
 await click('.work-filters button:nth-child(2)');
 await until(async()=>(await text()).includes('No hay productos vendidos que coincidan con los filtros.'));
 await click('[aria-label="Ajustes de inventario"]');
 await until(()=>evaluate("Boolean(document.querySelector('tbody .row-actions'))"));
 assert.ok((await text()).includes('Conteo físico de prueba'));
 assert.ok((await text()).includes('2 reservadas'));
 await click('tbody .row-actions button:first-child');
 await until(async()=>(await text()).includes('Ajuste #38 aprobado'));
 assert.equal(adjustment.estado,'APROBADA');
 await click('[aria-label="Decisiones de reposición"]');
 await until(()=>evaluate("Boolean(document.querySelector('.restock-reason'))"));
 assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.restock-reason p'),p=>p.textContent)"),[restockReason,'Sin motivo registrado']);
 assert.ok(await evaluate("Array.from(document.querySelector('.restock-reason').closest('tr').querySelectorAll('.row-actions button'),button=>button.textContent).includes('Aprobar')"));
 await evaluate("localStorage.setItem('pcf_token','expired')");
 await open();
 await until(()=>evaluate("Boolean(document.querySelector('.store-header .account-button'))"));
 assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"),false);
 assert.equal(await evaluate("localStorage.getItem('pcf_token')"),null);
 assert.deepEqual(errors,[],'Sin errores JavaScript durante la navegación');
});
