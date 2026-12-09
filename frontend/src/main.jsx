import React, {useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard,Package,Truck,Users,LogOut,Store,ShieldCheck,ChevronRight,CheckCircle2,AlertTriangle,ClipboardList,ReceiptText,X} from 'lucide-react';
import './style.css';
import './storefront.css';
import {api, post, patch, money, errMsg} from './api';
import Storefront from './Storefront';
import {ContentSkeleton} from './loading';
import {useDebounced, usePagedResource, Pagination, ListSearch, EntityPicker} from './pagination';
import './workspace.css';
import './delivery.css';
import Orders from './Orders';
import SalesReport from './SalesReport';

const roleName={ADMINISTRADOR:'Administrador',VENDEDOR:'Vendedor',BODEGA:'Bodega',JEFATURA:'Jefatura',CLIENTE:'Cliente'};
function initialPage(rol){return ({ADMINISTRADOR:'usuarios',JEFATURA:'inicio',BODEGA:'inventario'})[rol]||'catalogo';}
const nav=[
 {key:'usuarios',label:'Usuarios y roles',icon:Users,roles:['ADMINISTRADOR']},
 {key:'inicio',label:'Resumen operativo',labels:{JEFATURA:'Indicadores e informes'},icon:LayoutDashboard,roles:['ADMINISTRADOR','JEFATURA']},
 {key:'detalle-ventas',label:'Detalle de ventas',icon:ReceiptText,roles:['JEFATURA']},
 {key:'inventario',label:'Inventario',icon:Package,roles:['ADMINISTRADOR','BODEGA']},
 {key:'pedidos',label:'Pedidos online',labels:{BODEGA:'Preparación y entregas'},icon:ClipboardList,roles:['ADMINISTRADOR','BODEGA']},
 {key:'reposiciones',label:'Reposiciones',labels:{JEFATURA:'Decisiones de reposición'},icon:Truck,roles:['ADMINISTRADOR','BODEGA','JEFATURA']},
 {key:'ajustes',label:'Ajustes de inventario',icon:ClipboardList,roles:['BODEGA','JEFATURA']},
];
function BoxMessage({text,type='ok'}){return text?<div className={'message '+(type==='error'?'error':'ok')} role="status">{type==='error'?<AlertTriangle size={17}/>:<CheckCircle2 size={17}/>} {text}</div>:null;}
function Badge({value}){let cl=/sin stock|rechaz|cancelad/i.test(value)?'red':/bajo|pendient|preparando/i.test(value)?'amber':'green';return <span className={'pill '+cl}>{String(value||'—').replaceAll('_',' ')}</span>;}
function RoleSelect({value, onChange, inline = false, ...props}){
 return <select className={'role-select'+(inline?' role-select-inline':'')} data-role={value} value={value} onChange={event=>onChange(event.target.value)} {...props}>
  {Object.entries(roleName).map(([role,label])=><option key={role} value={role}>{label}</option>)}
 </select>;
}
function Card({children,title,action}){return <section className="card"><div className="card-heading"><h3>{title}</h3>{action}</div>{children}</section>;}
function Login({onLogin,onClose}){
 const [email,setEmail]=useState('');const [clave,setClave]=useState('');const [error,setError]=useState('');const [loading,setLoading]=useState(false);
 const [register,setRegister]=useState(false),[nombre,setNombre]=useState(''),[confirmation,setConfirmation]=useState('');
 function switchMode(){setRegister(v=>!v);setError('');setClave('');setConfirmation('');}
 async function submit(e){e.preventDefault();setError('');if(register&&clave!==confirmation){setError('Las contraseñas no coinciden');return;}setLoading(true);try{const r=await post(register?'/auth/registro':'/auth/login',register?{nombre,email,clave}:{email,clave});localStorage.setItem('pcf_token',r.token);onLogin(r.usuario);}catch(ex){setError(errMsg(ex));}finally{setLoading(false);}}
 const dialog=React.useRef(null);
 useEffect(()=>{const previous=document.activeElement;dialog.current.showModal();return ()=>{previous?.focus();};},[]);
 return <dialog ref={dialog} className="login-dialog" aria-labelledby="login-title" onCancel={onClose}><form onSubmit={submit} className="login-card"><button type="button" className="login-close" aria-label="Volver a la tienda" onClick={onClose}><X size={22}/></button><div className="login-icon"><ShieldCheck size={28}/></div><h2 id="login-title">{register?'Crear cuenta':'Iniciar sesión'}</h2><p>{register?'Regístrate para reservar productos y consultar tus pedidos.':'Ingresa a tu cuenta para confirmar tus pedidos o acceder a tu espacio de trabajo.'}</p>{register&&<label>Nombre completo<input value={nombre} autoComplete="name" minLength={3} maxLength={100} onChange={e=>setNombre(e.target.value)} required/></label>}<label>Correo electrónico<input value={email} type="email" autoComplete="username" maxLength={150} onChange={e=>setEmail(e.target.value)} required/></label><label>Contraseña<input value={clave} type="password" aria-describedby={register?'password-help':undefined} autoComplete={register?'new-password':'current-password'} minLength={register?8:undefined} onChange={e=>setClave(e.target.value)} required/></label>{register&&<small id="password-help" className="password-help">Usa al menos 8 caracteres.</small>}{register&&<label>Confirmar contraseña<input value={confirmation} type="password" autoComplete="new-password" minLength={8} onChange={e=>setConfirmation(e.target.value)} required/></label>}<BoxMessage type="error" text={error}/><button className="btn" disabled={loading}>{loading?'Procesando...':register?'Crear cuenta':'Iniciar sesión'} <ChevronRight size={17}/></button><div className="auth-switch">{register?'¿Ya tienes cuenta?':'¿No tienes cuenta?'} <button type="button" className="auth-link" disabled={loading} onClick={switchMode}>{register?'Iniciar sesión':'Regístrate'}</button></div></form></dialog>;
}
function Dashboard({rol,onNavigate}){
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  api('/indicadores',{signal:controller.signal}).then(setData).catch(e=>{
   if(!controller.signal.aborted)setError(errMsg(e));
  });
  return ()=>controller.abort();
 },[]);

 const jefe=rol==='JEFATURA';
 const date=new Intl.DateTimeFormat('es-CL',{dateStyle:'long',timeZone:'America/Santiago'}).format(new Date());
 const title=<div className="page-title"><h1>{jefe?'Indicadores e informes':'Resumen operativo'}</h1><p>{date}</p></div>;
 if(error)return <>{title}<BoxMessage type="error" text={error}/></>;
 if(!data)return <>{title}<ContentSkeleton label="Cargando indicadores"/></>;
 const {stock,ventas,pedidos,reposiciones,semanal}=data;
 const percent=value=>stock.productos?Math.round(100*(value??0)/stock.productos):0;
 const days=new Map();
 for(const {fecha,canal,total} of semanal){
  if(!days.has(fecha))days.set(fecha,{PRESENCIAL:0,ONLINE:0});
  days.get(fecha)[canal]=Number(total);
 }
 const weekly=Array.from(days);
 const maximum=Math.max(1,...weekly.flatMap(([,totals])=>Object.values(totals)));
 return <>{title}
  <div className="branch-overview">
   <section className="daily-sales">
    <h2>Ventas confirmadas hoy</h2><strong>{money(ventas.ventas_dia)}</strong><span>Presencial y online</span>
   </section>
   <section className="branch-priorities">
    <h2>{jefe?'Pendientes de la sucursal':'Seguimiento de la operación'}</h2>
    <button className="priority-row" onClick={()=>onNavigate('reposiciones')}><span>{jefe?'Reposiciones por decidir':'Reposiciones pendientes'}</span><b>{reposiciones.pendientes}</b><ChevronRight size={17}/></button>
    {jefe ? <div className="priority-row report-row"><span>Pedidos online en curso</span><b>{pedidos.pendientes}</b></div> : <button className="priority-row" onClick={()=>onNavigate('pedidos')}><span>Pedidos online en curso</span><b>{pedidos.pendientes}</b><ChevronRight size={17}/></button>}
   </section>
  </div>
  <div className="branch-detail">
   <Card title="Ventas por canal · últimos 7 días" action={jefe && <button type="button" className="workspace-action" onClick={()=>onNavigate('detalle-ventas')}>Ver detalle <ChevronRight size={16}/></button>}>
    {weekly.length ? <><div className="chart-legend"><span>● Presencial</span><span>● Online</span></div>
     <div className="mini-chart">{weekly.map(([day,totals])=><div className="chart-col" key={day}>
      <div className="bars"><i title={'Presencial '+money(totals.PRESENCIAL)} style={{height:(totals.PRESENCIAL/maximum*100)+'%'}}/><i className="gray" title={'Online '+money(totals.ONLINE)} style={{height:(totals.ONLINE/maximum*100)+'%'}}/></div>
      <small>{day.slice(8)}/{day.slice(5,7)}</small>
     </div>)}</div></> : <p className="empty">No hay ventas confirmadas en los últimos 7 días.</p>}
   </Card>
   <Card title="Estado del inventario" action={!jefe && <button type="button" className="workspace-action" onClick={()=>onNavigate('inventario')}>Ver stock <ChevronRight size={16}/></button>}>
    <dl className="inventory-summary">
     <div><dt>Productos activos</dt><dd>{stock.productos}</dd></div>
     <div><dt>Disponibilidad</dt><dd>{percent(stock.disponibles)}%</dd></div>
     <div><dt>Unidades reservadas</dt><dd>{stock.reservadas}</dd></div>
     <div><dt>Bajo mínimo</dt><dd>{stock.bajo_minimo}</dd></div>
     <div><dt>Cumplimiento del mínimo <small>Meta ≥ 90%</small></dt><dd>{percent(stock.sobre_minimo)}%</dd></div>
     <div><dt>Quiebre de stock <small>Meta ≤ 5%</small></dt><dd>{percent(stock.agotados)}%</dd></div>
    </dl>
   </Card>
  </div>
 </>;
}

function Inventory({rol,onRestock,onAdjustments}){
 const warehouse=rol==='BODEGA';
 const [search,setSearch]=useState(''),[selected,setSelected]=useState(''),[delta,setDelta]=useState(''),[motivo,setMotivo]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const [criticalOnly,setCriticalOnly]=useState(false);
 const settled=useDebounced(search);
 const stock=usePagedResource('/inventario',{buscar:settled,sort:warehouse?'prioridad':'',stock:criticalOnly?'critico':''});
 const movements=usePagedResource('/movimientos');
 const products=stock.items,mov=movements.items,loading=stock.loading;
 async function adjust(e){
  e.preventDefault();
  if(saving)return;
  setMessage('');
  setError('');
  setSaving(true);
  try{
   const request=await post('/inventario/ajuste',{producto_id:Number(selected),delta:Number(delta),motivo});
   setMessage(`Solicitud de ajuste #${request.id} enviada a Jefatura.`);
   setDelta('');
   setMotivo('');
  }catch(ex){setError(errMsg(ex));}
  finally{setSaving(false);}
 }
 if(loading&&!stock.key)return <ContentSkeleton/>;
 return <>
  <div className="page-title"><h1>{warehouse?'Existencias de bodega':'Inventario de la sucursal'}</h1></div>
  <BoxMessage text={message}/>
  <BoxMessage text={error||stock.error||movements.error} type="error"/>
  <div className={warehouse?'stock-desk stock-desk-editable':'stock-desk'}>
   <Card title="Stock de productos">
    {warehouse&&<div className="work-filters" role="group" aria-label="Filtrar existencias">
     <button type="button" aria-pressed={!criticalOnly} onClick={()=>setCriticalOnly(false)}>Todos</button>
     <button type="button" aria-pressed={criticalOnly} onClick={()=>setCriticalOnly(true)}>Requieren reposición</button>
    </div>}
    <ListSearch value={search} onChange={setSearch} label="Buscar por producto o SKU"/>
    <div className="table-wrap" aria-busy={loading}>
     <table>
      <thead><tr><th>SKU</th><th>Producto</th><th>Físico</th><th>Reservado</th><th>Disponible</th><th>Mínimo</th><th>Estado</th>{warehouse&&<th>Acciones</th>}</tr></thead>
      <tbody>{!loading&&products.map(p=><tr key={p.id}>
       <td>{p.sku}</td><td>{p.nombre}</td><td>{p.stock_fisico}</td><td>{p.stock_reservado}</td>
       <td><b>{p.disponible}</b></td><td>{p.stock_minimo}</td><td><Badge value={p.estado}/></td>
       {warehouse&&<td>{p.disponible<=p.stock_minimo&&<div className="row-actions">
        <button type="button" aria-label={`Pedir reposición de ${p.nombre}`} onClick={()=>onRestock(p)}>Pedir reposición</button>
       </div>}</td>}
      </tr>)}</tbody>
     </table>
     {loading ? <p className="empty">Cargando existencias…</p> : !stock.error&&!products.length&&<p className="empty">No hay productos que coincidan con la búsqueda y los filtros.</p>}
    </div>
    <Pagination resource={stock} label="productos"/>
   </Card>
   {warehouse&&<Card title="Solicitar ajuste" action={<button type="button" className="workspace-action" onClick={onAdjustments}>Ver solicitudes</button>}>
    <form onSubmit={adjust} className="form-grid">
     <EntityPicker value={selected} onChange={setSelected}/>
     <label>Cambio en unidades<input name="delta" type="number" min="-10000" max="10000" placeholder="Ej.: +5 o -2" value={delta} onChange={e=>setDelta(e.target.value)} required/></label>
     <label className="wide">Motivo del ajuste<input name="motivo" value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Ej.: conteo físico de bodega" required minLength={5}/></label>
     <button type="submit" className="btn" disabled={saving||!selected||!Number(delta)}>{saving?'Enviando…':'Enviar a Jefatura'}</button>
    </form>
   </Card>}
   <Card title="Movimientos recientes">
    <div className="movements">{mov.map(x=><div key={x.id}><Badge value={x.tipo}/><div><b>{x.producto}</b><small>{new Date(x.creado_en).toLocaleString('es-CL')}</small>{x.tipo.startsWith('AJUSTE_')&&x.motivo&&<small className="adjustment-reason">{x.motivo}</small>}</div><strong>{x.cantidad}</strong></div>)}</div>
    <Pagination resource={movements} label="movimientos"/>
   </Card>
  </div>
 </>;
}
function InventoryAdjustments({rol}){
 const canDecide=rol==='JEFATURA';
 const [status,setStatus]=useState(canDecide?'PENDIENTE':'');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const resource=usePagedResource('/inventario/ajustes',{estado:status});
 async function decide(request,estado){
  if(busy)return;
  setBusy(true);setError('');setMessage('');
  try{
   await patch(`/inventario/ajustes/${request.id}/decision`,{estado});
   setMessage(estado==='APROBADA'?`Ajuste #${request.id} aprobado. Se actualizó el stock.`:`Solicitud de ajuste #${request.id} rechazada.`);
   resource.reload();
  }catch(ex){
   setError(errMsg(ex));
   if(ex.status===409)resource.reload();
  }finally{setBusy(false);}
 }
 return <>
  <div className="page-title"><h1>{canDecide?'Revisión de ajustes de inventario':'Mis solicitudes de ajuste'}</h1></div>
  <BoxMessage text={message}/><BoxMessage text={error||resource.error} type="error"/>
  <div className="work-filters" role="group" aria-label="Filtrar ajustes de inventario">
   {[['','Todas'],['PENDIENTE','Por decidir'],['APROBADA','Aprobadas'],['RECHAZADA','Rechazadas']].map(([value,label])=>
    <button type="button" key={value} aria-pressed={status===value} onClick={()=>{setStatus(value);setError('');setMessage('');}}>{label}</button>)}
  </div>
  <Card title="Solicitudes de ajuste">
   <div className="table-wrap" aria-busy={resource.loading}>
    <table>
     <thead><tr><th>N°</th><th>Producto</th><th>Cambio</th><th>Motivo</th>{canDecide&&<><th>Stock actual</th><th>Solicitante</th></>}<th>Fecha de solicitud</th><th>Estado</th>{canDecide&&<th>Acciones</th>}</tr></thead>
     <tbody>{!resource.loading&&resource.items.map(request=><tr key={request.id}>
      <td>#{request.id}</td>
      <td>{request.producto}<br/><small>SKU {request.sku}</small></td>
      <td><strong>{request.delta>0?'+':''}{request.delta}</strong></td>
      <td className="adjustment-reason">{request.motivo}</td>
      {canDecide&&<><td>{request.stock_fisico==null?'No disponible':<>{request.stock_fisico} físicas<br/><small>{request.stock_reservado} reservadas</small></>}</td><td>{request.solicitante}</td></>}
      <td>{new Date(request.creada_en).toLocaleDateString('es-CL',{timeZone:'America/Santiago'})}</td>
      <td><Badge value={request.estado}/></td>
      {canDecide&&<td>{request.estado==='PENDIENTE'&&<div className="row-actions">
       <button type="button" disabled={busy} onClick={()=>decide(request,'APROBADA')}>Aprobar</button>
       <button type="button" className="danger" disabled={busy} onClick={()=>decide(request,'RECHAZADA')}>Rechazar</button>
      </div>}</td>}
     </tr>)}</tbody>
    </table>
    {resource.loading?<p className="empty">Cargando solicitudes…</p>:!resource.error&&!resource.items.length&&<p className="empty">No hay solicitudes en esta vista.</p>}
   </div>
   <Pagination resource={resource} label="ajustes"/>
  </Card>
 </>;
}
function Restock({rol,initialProduct}){
 const warehouse=rol==='BODEGA', canDecide=rol==='JEFATURA';
 const initialSupplier=initialProduct?{id:initialProduct.proveedor_id,nombre:initialProduct.proveedor}:null;
 const [supplier,setSupplier]=useState(initialSupplier?String(initialSupplier.id):'');
 const [product,setProduct]=useState(initialProduct?String(initialProduct.id):'');
 const [qty,setQty]=useState(10),[obs,setObs]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const [status,setStatus]=useState(warehouse?'':'PENDIENTE'),[busy,setBusy]=useState(false);
 const resource=usePagedResource('/reposiciones',{estado:status});
 const {items,loading,summary,reload}=resource;

 async function save(operation){
  setBusy(true);
  setError('');
  setMessage('');
  try{
   setMessage(await operation());
   reload();
  }catch(ex){setError(errMsg(ex));}
  finally{setBusy(false);}
 }
 function create(e){
  e.preventDefault();
  save(async()=>{
   const result=await post('/reposiciones',{proveedor_id:Number(supplier),items:[{producto_id:Number(product),cantidad:Number(qty)}],observaciones:obs});
   setProduct('');
   setObs('');
   return 'Solicitud de reposición #'+result.id+' creada';
  });
 }
 function decide(id,estado){
  save(async()=>{
   await patch('/reposiciones/'+id+'/decision',{estado,observaciones:estado==='RECHAZADA'?'Revisar cantidades y demanda':'Aprobado'});
   return 'Solicitud #'+id+': '+estado.toLowerCase();
  });
 }
 function receive(id){
  save(async()=>{
   await post('/reposiciones/'+id+'/recepcion',{});
   return 'Solicitud #'+id+' recibida y sumada al inventario';
  });
 }

 return <>
  <div className="page-title"><h1>{canDecide?'Revisión de reposiciones':'Reposiciones de stock'}</h1></div>
  <BoxMessage text={message}/>
  <BoxMessage text={error||resource.error} type="error"/>
  <div className="work-filters" role="group" aria-label="Filtrar reposiciones">
   <button type="button" aria-pressed={status===''} onClick={()=>setStatus('')}>Todas</button>
   <button type="button" aria-pressed={status==='PENDIENTE'} onClick={()=>setStatus('PENDIENTE')}>Por decidir{summary.pendientes!=null && <span>{summary.pendientes}</span>}</button>
   <button type="button" aria-pressed={status==='APROBADA'} onClick={()=>setStatus('APROBADA')}>Por recibir{summary.aprobadas!=null && <span>{summary.aprobadas}</span>}</button>
  </div>
  <div className={warehouse?'stock-desk stock-desk-editable':'stock-desk'}>
   <Card title="Solicitudes">
    <div className="table-wrap" aria-busy={loading}>
     <table>
      <thead><tr><th>N°</th><th>Proveedor</th><th>Detalle</th><th>Estado</th><th>Fecha</th>{(warehouse||canDecide)&&<th>Acciones</th>}</tr></thead>
      <tbody>{!loading&&items.map(request=><tr key={request.id}>
       <td>#{request.id}</td><td>{request.proveedor}</td>
       <td>
        {request.detalle}
        {canDecide&&<div className="restock-reason">
         <strong>{request.estado==='PENDIENTE'?'Motivo de reposición':'Motivo y observaciones'}</strong>
         <p>{request.observaciones?.trim() || 'Sin motivo registrado'}</p>
        </div>}
       </td>
       <td><Badge value={request.estado}/></td><td>{new Date(request.creada_en).toLocaleDateString('es-CL',{timeZone:'America/Santiago'})}</td>
       {(warehouse||canDecide)&&<td><div className="row-actions">
        {canDecide&&request.estado==='PENDIENTE'&&<>
         <button disabled={busy} onClick={()=>decide(request.id,'APROBADA')}>Aprobar</button>
         <button className="danger" disabled={busy} onClick={()=>decide(request.id,'RECHAZADA')}>Rechazar</button>
        </>}
        {warehouse&&request.estado==='APROBADA'&&<button disabled={busy} onClick={()=>receive(request.id)}>Recepcionar</button>}
       </div></td>}
      </tr>)}</tbody>
     </table>
     {loading ? <p className="empty">Cargando solicitudes…</p> : !resource.error&&!items.length&&<p className="empty">No hay solicitudes en esta vista.</p>}
    </div>
    <Pagination resource={resource} label="reposiciones"/>
   </Card>
   {warehouse&&<Card title="Nueva solicitud">
    <form onSubmit={create} className="form-grid">
     <EntityPicker type="proveedores" value={supplier} initialItem={initialSupplier} onChange={value=>{setSupplier(value);setProduct('');}} label="Proveedor"/>
     {supplier&&<EntityPicker key={supplier} value={product} initialItem={initialProduct} onChange={setProduct} supplier={supplier}/>}
     <label>Cantidad<input type="number" min="1" max="100" value={qty} onChange={e=>setQty(e.target.value)} required/></label>
     <label>Motivo de reposición<input value={obs} onChange={e=>setObs(e.target.value)}/></label>
     <button className="btn" disabled={busy||!supplier||!product}>Crear solicitud</button>
    </form>
   </Card>}
  </div>
 </>;
}
function UsersPage({currentUserId}){
 const [search,setSearch]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [form,setForm]=useState({nombre:'',email:'',clave:'',rol:'VENDEDOR'});
 const [workingAccess,setWorkingAccess]=useState(null),[changingRole,setChangingRole]=useState(null);
 const settled=useDebounced(search),resource=usePagedResource('/usuarios',{buscar:settled});
 const {items:users,setItems:setUsers,loading,reload:load}=resource;
 async function save(e){e.preventDefault();setError('');try{await post('/usuarios',form);setMessage('Usuario creado correctamente');setForm({nombre:'',email:'',clave:'',rol:'VENDEDOR'});load();}catch(ex){setError(errMsg(ex));}}
 async function changeAccess(u){
  const activo=!u.activo;
  setWorkingAccess(u.id);setError('');setMessage('');
  try{
   const result=activo?await patch(`/usuarios/${u.id}/activar`,{}):await api(`/usuarios/${u.id}`,{method:'DELETE'});
   setUsers(prev=>prev.map(item=>item.id===u.id?{...item,activo:result.usuario.activo}:item));
   setMessage(result.message);
  }catch(ex){setError(errMsg(ex));}finally{setWorkingAccess(null);}
 }
 async function changeRole(u,rol){
  setChangingRole(u.id);setError('');setMessage('');
  try{const result=await patch(`/usuarios/${u.id}/rol`,{rol});setUsers(prev=>prev.map(item=>String(item.id)===String(u.id)?{...item,rol:result.usuario.rol}:item));setMessage(`Rol de ${u.nombre} actualizado a ${roleName[rol]}`);}catch(ex){setError(errMsg(ex));}finally{setChangingRole(null);}
 }
 if(loading&&!resource.key)return <ContentSkeleton/>;
 return <>
  <div className="page-title"><h1>Cuentas y permisos</h1></div>
  <BoxMessage text={message}/><BoxMessage type="error" text={error||resource.error}/>
  <div className="users-layout">
   <Card title="Directorio de usuarios">
    <ListSearch value={search} onChange={setSearch} label="Buscar por nombre o correo"/>
    <div className="table-wrap">
     <table>
      <thead><tr><th>Cuenta</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
      <tbody>{users.map(u=>{
       const accessLocked=workingAccess!==null||changingRole!==null||String(u.id)===String(currentUserId);
       return <tr key={u.id}>
        <td><b>{u.nombre}</b><small className="account-email">{u.email}</small></td>
        <td><RoleSelect inline aria-label={`Cambiar rol de ${u.nombre}`} value={u.rol} disabled={!u.activo||accessLocked} onChange={role=>changeRole(u,role)}/></td>
        <td><span className={'pill '+(u.activo?'green':'red')}>{u.activo?'Activo':'Inactivo'}</span></td>
        <td><div className="row-actions"><button className={u.activo?'danger':undefined} disabled={accessLocked} onClick={()=>changeAccess(u)}>{workingAccess===u.id?'Actualizando...':u.activo?'Desactivar':'Activar'}</button></div></td>
       </tr>;
      })}</tbody>
     </table>
    </div>
    <Pagination resource={resource} label="usuarios"/>
   </Card>
   <Card title="Nueva cuenta">
    <form className="form-grid" onSubmit={save}>
     {['nombre','email','clave'].map(k=><label key={k}>{({nombre:'Nombre completo',email:'Correo',clave:'Contraseña'})[k]}<input type={k==='clave'?'password':k==='email'?'email':'text'} minLength={k==='clave'?8:undefined} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} required/></label>)}
     <label>Rol<RoleSelect value={form.rol} onChange={role=>setForm({...form,rol:role})}/></label>
     <button className="btn">Crear usuario</button>
    </form>
   </Card>
  </div>
 </>;
}
function App(){
 const [user,setUser]=useState(null);
 const [page,setPage]=useState('catalogo');
 const [restockProduct,setRestockProduct]=useState(null);
 const [checkingSession,setCheckingSession]=useState(()=>Boolean(localStorage.getItem('pcf_token')));
 const [showLogin,setShowLogin]=useState(false);
 function navigateWorkspace(next,product=null){setRestockProduct(product);setPage(next);}
 function login(u){setUser(u);navigateWorkspace(initialPage(u.rol));setShowLogin(false);}
 function logout(){localStorage.removeItem('pcf_user');localStorage.removeItem('pcf_token');setUser(null);navigateWorkspace('catalogo');}
 useEffect(()=>{
  if(!localStorage.getItem('pcf_token'))return;
  let cancelled=false;
  async function refreshIdentity(){
   try{const current=await api('/auth/me');if(cancelled)return;setUser(current);if(current.rol!==user?.rol)navigateWorkspace(initialPage(current.rol));}
   catch(ex){if(!cancelled&&ex.status===401)logout();}
   finally{if(!cancelled)setCheckingSession(false);}
  }
  refreshIdentity();
  window.addEventListener('focus',refreshIdentity);
  const timer=setInterval(()=>{if(document.visibilityState==='visible')refreshIdentity();},60000);
  return ()=>{cancelled=true;window.removeEventListener('focus',refreshIdentity);clearInterval(timer);};
 },[user?.id,user?.rol]);
 if(checkingSession)return <main className="store-main"><ContentSkeleton label="Verificando sesión"/></main>;
 const isSeller=user?.rol==='VENDEDOR';
 if(!user||user.rol==='CLIENTE'||isSeller)return <Storefront
   key={isSeller?'vendedor-'+user.id:'tienda'}
   user={user} page={page} setPage={setPage} onLogout={logout} onRequestLogin={()=>setShowLogin(true)}
   onSessionExpired={()=>{logout();setShowLogin(true);}}
   orders={user?.rol==='CLIENTE'?<Orders rol={user.rol} onContinueShopping={()=>setPage('catalogo')}/>:null}
   authDialog={showLogin?<Login onLogin={login} onClose={()=>setShowLogin(false)}/>:null}
 />;
 const allowed=nav.filter(item=>item.roles.includes(user.rol)).map(item=>({...item,label:item.labels?.[user.rol]??item.label}));
 const currentPage=allowed.find(item=>item.key===page)?.key ?? initialPage(user.rol);
 return <div className="shell workspace-shell" data-role={user.rol}>
   <aside className="sidebar">
     <picture className="workspace-brand">
       <source media="(max-width: 760px)" srcSet="/images/brand/pc-factory-icon.png" width="57" height="57"/>
       <img src="/images/brand/pc-factory-logo.svg" alt="PC Factory" width="912" height="253"/>
     </picture>
     <nav aria-label="Módulos de trabajo">
       {allowed.map(({key,label,icon:Icon})=><button key={key} className={'nav-link '+(currentPage===key?'active':'')} aria-label={label} aria-current={currentPage===key?'page':undefined} title={label} onClick={()=>{if(currentPage!==key)navigateWorkspace(key);}}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>)}
     </nav>
     <div className="side-footer"><div className="side-location"><Store size={17}/> Sucursal Antofagasta</div></div>
   </aside>
   <div className="content">
     <header className="topbar">
       <div className="workspace-breadcrumb"><b>{roleName[user.rol]}</b><ChevronRight size={15} aria-hidden="true"/><span>{allowed.find(item=>item.key===currentPage)?.label}</span></div>
       <div className="right-head">
         <div className="avatar" aria-hidden="true">{user.nombre.slice(0,1)}</div>
         <b>{user.nombre}</b>
         <button type="button" className="workspace-logout" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={19}/></button>
       </div>
     </header>
     <main>
       <div className="workspace-module" key={currentPage}>
         {currentPage==='inicio'&&<Dashboard rol={user.rol} onNavigate={navigateWorkspace}/>}
         {currentPage==='detalle-ventas'&&<SalesReport/>}
         {currentPage==='pedidos'&&<Orders rol={user.rol}/>}
         {currentPage==='inventario'&&<Inventory rol={user.rol} onRestock={product=>navigateWorkspace('reposiciones',product)} onAdjustments={()=>navigateWorkspace('ajustes')}/>}
         {currentPage==='ajustes'&&<InventoryAdjustments rol={user.rol}/>}
         {currentPage==='reposiciones'&&<Restock rol={user.rol} initialProduct={restockProduct}/>}
         {currentPage==='usuarios'&&<UsersPage currentUserId={user.id}/>}
       </div>
     </main>
   </div>
 </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
