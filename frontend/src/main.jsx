import React, {useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard,ShoppingCart,ShoppingBag,Package,Truck,Users,LogOut,Store,ShieldCheck,ChevronRight,CheckCircle2,AlertTriangle,Box,ClipboardList,BarChart3,X} from 'lucide-react';
import './style.css';
import './storefront.css';
import {api, post, patch, money, errMsg} from './api';
import Commerce from './Commerce';
import Storefront from './Storefront';
import {ContentSkeleton} from './loading';
import {useDebounced, usePagedResource, Pagination, ListSearch, EntityPicker} from './pagination';
import './workspace.css';
import './delivery.css';
import Orders from './Orders';

const roleName={ADMINISTRADOR:'Administrador',VENDEDOR:'Vendedor',BODEGA:'Bodega',JEFATURA:'Jefatura',CLIENTE:'Cliente'};
const roleDetails={
 ADMINISTRADOR:{title:'Administración de la sucursal',description:'Gestiona cuentas y permisos, y consulta el estado de la operación.',icon:ShieldCheck,action:'usuarios'},
 VENDEDOR:{title:'Punto de venta',description:'Registra ventas presenciales y pedidos para clientes. Consulta disponibilidad antes de confirmar.',icon:ShoppingCart,action:'asistido'},
 BODEGA:{title:'Operaciones de bodega',description:'Controla las existencias, prepara pedidos y recibe reposiciones aprobadas.',icon:Package,action:'pedidos'},
 JEFATURA:{title:'Gestión de la sucursal',description:'Revisa los indicadores de operación y decide qué solicitudes de reposición aprobar.',icon:BarChart3,action:'reposiciones'},
};
function initialPage(rol){return ({ADMINISTRADOR:'inicio',JEFATURA:'inicio',BODEGA:'inventario',VENDEDOR:'venta',CLIENTE:'catalogo'})[rol]||'catalogo';}
const nav=[
 {key:'inicio',label:'Panel principal',icon:LayoutDashboard,roles:['ADMINISTRADOR','JEFATURA']},
 {key:'venta',label:'Venta presencial',icon:ShoppingCart,roles:['VENDEDOR']},
 {key:'asistido',label:'Registrar pedido',icon:ShoppingBag,roles:['VENDEDOR']},
 {key:'pedidos',label:'Pedidos online',icon:ClipboardList,roles:['ADMINISTRADOR','BODEGA','JEFATURA','VENDEDOR']},
 {key:'inventario',label:'Inventario / Bodega',icon:Package,roles:['ADMINISTRADOR','BODEGA','JEFATURA']},
 {key:'reposiciones',label:'Reposición',icon:Truck,roles:['ADMINISTRADOR','BODEGA','JEFATURA']},
 {key:'usuarios',label:'Usuarios y roles',icon:Users,roles:['ADMINISTRADOR']},
];
function BoxMessage({text,type='ok'}){return text?<div className={'message '+(type==='error'?'error':'ok')} role="status">{type==='error'?<AlertTriangle size={17}/>:<CheckCircle2 size={17}/>} {text}</div>:null;}
function Badge({value}){let cl=/sin stock|rechaz|cancelad/i.test(value)?'red':/bajo|pendient|preparando/i.test(value)?'amber':'green';return <span className={'pill '+cl}>{String(value||'—').replaceAll('_',' ')}</span>;}
function RoleBadge({rol}){return <span className="pill role-badge" data-role={rol}>{roleName[rol]||rol}</span>;}
function Stat({label,value,icon:Icon,sub}){return <div className="stat"><div className="stat-icon"><Icon size={23}/></div><div><p>{label}</p><strong>{value}</strong><small>{sub}</small></div></div>;}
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
function Dashboard(){
 const [d,setD]=useState(null),[error,setError]=useState('');
 useEffect(()=>{api('/indicadores').then(setD).catch(e=>setError(errMsg(e)));},[]);
 if(error)return <BoxMessage type="error" text={error}/>;
 if(!d)return <ContentSkeleton label="Cargando indicadores"/>;
 const percent = value => d.stock.productos ? Math.round(100 * (value ?? 0) / d.stock.productos) : 0;
 const availability = percent(d.stock.disponibles);
 const weekly=Object.values(d.semanal.reduce((a,v)=>{let f=v.fecha.slice(0,10);a[f]??={fecha:f,presencial:0,online:0};a[f][v.canal==='ONLINE'?'online':'presencial']+=Number(v.total);return a;},{}));
 const maximum=Math.max(1,...weekly.flatMap(a=>[a.presencial,a.online]));
 return <><div className="page-title"><h1>Panel de control</h1><p>Resumen de la operación · Sucursal Antofagasta</p></div><div className="stats"><Stat label="Ventas del día" value={money(d.ventas.ventas_dia)} icon={ShoppingCart} sub="Ventas confirmadas y entregadas"/><Stat label="Productos activos" value={d.stock.productos} icon={Box} sub={`${d.stock.bajo_minimo} bajo mínimo`}/><Stat label="Pedidos online" value={d.pedidos.pendientes} icon={ShoppingBag} sub="Por preparar o entregar"/><Stat label="Reposiciones" value={d.reposiciones.pendientes} icon={Truck} sub="Solicitudes pendientes"/></div>
 <div className="two-col"><Card title="Ventas recientes por canal"><p className="muted">Cifras demostrativas en pesos chilenos</p><div className="chart-legend"><span>● Presencial</span><span>● Online</span></div><div className={"mini-chart "+(!weekly.length?"empty-chart":"")}>{!weekly.length&&<><BarChart3 size={34}/><b>Sin ventas en los últimos 7 días</b><span>Las ventas confirmadas aparecerán aquí.</span></>}{weekly.map(w=><div className="chart-col" key={w.fecha}><div className="bars"><i title={money(w.presencial)} style={{height:(Math.max(4,w.presencial/maximum*100))+'%'}}/><i className="gray" title={money(w.online)} style={{height:(Math.max(4,w.online/maximum*100))+'%'}}/></div><small>{w.fecha.slice(5)}</small></div>)}</div></Card><Card title="Estado del inventario"><div className="big-number">{availability}% <span>disponibilidad</span></div><div className="progress"><div style={{width:availability+'%'}}/></div><div className="status-line"><span>Reservas pendientes</span><b>{d.stock.reservadas} unidades</b></div><div className="status-line"><span>Cumplimiento del mínimo <small>Meta ≥ 90%</small></span><b>{percent(d.stock.sobre_minimo)}%</b></div><div className="status-line"><span>Quiebre de stock <small>Meta ≤ 5%</small></span><b>{percent(d.stock.agotados)}%</b></div></Card></div></>;
}

function Inventory({rol}){
 const [search,setSearch]=useState(''),[selected,setSelected]=useState(''),[delta,setDelta]=useState(''),[motivo,setMotivo]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const settled=useDebounced(search);
 const stock=usePagedResource('/inventario',{buscar:settled}),movements=usePagedResource('/movimientos');
 const products=stock.items,mov=movements.items,loading=stock.loading;
 function load(){stock.reload();movements.reload();}
 async function adjust(e){e.preventDefault();setError('');try{await post('/inventario/ajuste',{producto_id:Number(selected),delta:Number(delta),motivo});setMessage('Movimiento registrado y stock actualizado');setDelta('');setMotivo('');load();}catch(ex){setError(errMsg(ex));}}
 if(loading&&!stock.key)return <ContentSkeleton/>;
 return <><div className="page-title"><h1>Inventario · Bodega</h1><p>Existencias físicas, reservas online y alertas de reposición</p></div><BoxMessage text={message}/><BoxMessage text={error||stock.error||movements.error} type="error"/><Card title="Stock de productos"><ListSearch value={search} onChange={setSearch} label="Buscar por producto o SKU"/><div className="table-wrap"><table><thead><tr><th>SKU</th><th>Producto</th><th>Físico</th><th>Reservado</th><th>Disponible</th><th>Mínimo</th><th>Estado</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.sku}</td><td>{p.nombre}</td><td>{p.stock_fisico}</td><td>{p.stock_reservado}</td><td><b>{p.disponible}</b></td><td>{p.stock_minimo}</td><td><Badge value={p.estado}/></td></tr>)}</tbody></table></div><Pagination resource={stock} label="productos"/></Card><div className="two-col">{rol==='BODEGA'&&<Card title="Ajuste de inventario"><form onSubmit={adjust} className="form-grid"><EntityPicker value={selected} onChange={setSelected}/><label>Cambio en unidades<input type="number" placeholder="Ej.: +5 o -2" value={delta} onChange={e=>setDelta(e.target.value)} required/></label><label className="wide">Motivo del movimiento<input value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Ej.: conteo físico de bodega" required minLength={5}/></label><button className="btn">Registrar ajuste</button></form></Card>}<Card title="Movimientos recientes"><div className="movements">{mov.map(x=><div key={x.id}><Badge value={x.tipo}/><div><b>{x.producto}</b><small>{new Date(x.creado_en).toLocaleString('es-CL')}</small></div><strong>{x.cantidad}</strong></div>)}</div><Pagination resource={movements} label="movimientos"/></Card></div></>;
}
function Restock({rol}){
 const [supplier,setSupplier]=useState(''),[product,setProduct]=useState(''),[qty,setQty]=useState(10),[obs,setObs]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const resource=usePagedResource('/reposiciones');
 const {items:reps,loading,reload:load}=resource;
 async function create(e){e.preventDefault();setError('');try{const r=await post('/reposiciones',{proveedor_id:Number(supplier),items:[{producto_id:Number(product),cantidad:Number(qty)}],observaciones:obs});setMessage('Solicitud de reposición #'+r.id+' creada');setProduct('');setObs('');load();}catch(ex){setError(errMsg(ex));}}
 async function decide(id,estado){setError('');try{await patch(`/reposiciones/${id}/decision`,{estado,observaciones:estado==='RECHAZADA'?'Revisar cantidades y demanda':'Aprobado'});setMessage(`Solicitud #${id}: ${estado.toLowerCase()}`);load();}catch(ex){setError(errMsg(ex));}}
 async function receive(id){setError('');try{await post(`/reposiciones/${id}/recepcion`,{});setMessage(`Solicitud #${id} recibida y sumada al inventario`);load();}catch(ex){setError(errMsg(ex));}}
 if(loading&&!resource.key)return <ContentSkeleton/>;
 return <><div className="page-title"><h1>Solicitudes de reposición</h1><p>Bodega solicita · Jefatura aprueba · Bodega recepciona</p></div><BoxMessage text={message}/><BoxMessage text={error||resource.error} type="error"/><div className="stats stats-3"><Stat label="Solicitudes" value={resource.total} icon={Truck} sub="Total de solicitudes"/><Stat label="Pendientes" value={resource.summary.pendientes||0} icon={AlertTriangle} sub="Esperan aprobación"/><Stat label="Aprobadas" value={resource.summary.aprobadas||0} icon={CheckCircle2} sub="Listas para recepción"/></div><Card title="Seguimiento"><div className="table-wrap"><table><thead><tr><th>N°</th><th>Proveedor</th><th>Detalle</th><th>Estado</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>{reps.map(r=><tr key={r.id}><td>#{r.id}</td><td>{r.proveedor}</td><td>{r.detalle}</td><td><Badge value={r.estado}/></td><td>{new Date(r.creada_en).toLocaleDateString('es-CL')}</td><td><div className="row-actions">{rol==='JEFATURA'&&r.estado==='PENDIENTE'&&<><button onClick={()=>decide(r.id,'APROBADA')}>Aprobar</button><button className="danger" onClick={()=>decide(r.id,'RECHAZADA')}>Rechazar</button></>}{rol==='BODEGA'&&r.estado==='APROBADA'&&<button onClick={()=>receive(r.id)}>Recepcionar</button>}</div></td></tr>)}</tbody></table>{!reps.length&&<p className="empty">Sin solicitudes registradas.</p>}</div><Pagination resource={resource} label="reposiciones"/></Card>{rol==='BODEGA'&&<Card title="Nueva solicitud de reposición"><form onSubmit={create} className="form-grid"><EntityPicker type="proveedores" value={supplier} onChange={value=>{setSupplier(value);setProduct('');}} label="Proveedor"/>{supplier?<EntityPicker key={supplier} value={product} onChange={setProduct} supplier={supplier}/>:<p className="picker-hint">Selecciona un proveedor para buscar sus productos.</p>}<label>Cantidad<input type="number" min="1" max="100" value={qty} onChange={e=>setQty(e.target.value)} required/></label><label>Observaciones<input value={obs} onChange={e=>setObs(e.target.value)} placeholder="Motivo de reposición"/></label><button className="btn" disabled={!supplier||!product}>Crear solicitud</button></form><p className="footnote">Nota: cada producto debe corresponder al proveedor seleccionado. Los lotes parciales quedan para una siguiente iteración.</p></Card>}</>;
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
 return <><div className="page-title"><h1>Gestión de usuarios</h1><p>Accesos y privilegios según perfil</p></div><BoxMessage text={message}/><BoxMessage type="error" text={error||resource.error}/><div className="users-layout"><Card title="Usuarios registrados"><ListSearch value={search} onChange={setSearch} label="Buscar por nombre o correo"/><div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.nombre}</td><td>{u.email}</td><td><div className="user-role"><RoleBadge rol={u.rol}/><select aria-label={`Cambiar rol de ${u.nombre}`} value={u.rol} disabled={!u.activo||workingAccess!==null||changingRole!==null||String(u.id)===String(currentUserId)} onChange={e=>changeRole(u,e.target.value)}>{Object.keys(roleName).map(rol=><option key={rol} value={rol}>{roleName[rol]}</option>)}</select></div></td><td><Badge value={u.activo?'Activo':'Inactivo'}/></td><td><div className="row-actions"><button className={u.activo?'danger':undefined} disabled={workingAccess!==null||changingRole!==null||String(u.id)===String(currentUserId)} onClick={()=>changeAccess(u)}>{workingAccess===u.id?'Actualizando...':u.activo?'Desactivar':'Activar'}</button></div></td></tr>)}</tbody></table></div><Pagination resource={resource} label="usuarios"/></Card><Card title="Crear usuario"><form className="form-grid" onSubmit={save}>{['nombre','email','clave'].map(k=><label key={k}>{({nombre:'Nombre completo',email:'Correo',clave:'Contraseña'})[k]}<input type={k==='clave'?'password':k==='email'?'email':'text'} minLength={k==='clave'?8:undefined} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} required/></label>)}<label>Rol<select value={form.rol} onChange={e=>setForm({...form,rol:e.target.value})}>{Object.keys(roleName).map(x=><option key={x} value={x}>{roleName[x]}</option>)}</select></label><button className="btn">Crear usuario</button></form></Card></div></>;
}
function App(){
 const [user,setUser]=useState(null);
 const [page,setPage]=useState('catalogo');
 const [checkingSession,setCheckingSession]=useState(()=>Boolean(localStorage.getItem('pcf_token')));
 const [showLogin,setShowLogin]=useState(false);
 function login(u){setUser(u);setPage(initialPage(u.rol));setShowLogin(false);}
 function logout(){localStorage.removeItem('pcf_user');localStorage.removeItem('pcf_token');setUser(null);setPage('catalogo');}
 useEffect(()=>{
  if(!localStorage.getItem('pcf_token'))return;
  let cancelled=false;
  async function refreshIdentity(){
   try{const current=await api('/auth/me');if(cancelled)return;setUser(current);if(current.rol!==user?.rol)setPage(initialPage(current.rol));}
   catch(ex){if(!cancelled&&ex.status===401)logout();}
   finally{if(!cancelled)setCheckingSession(false);}
  }
  refreshIdentity();
  window.addEventListener('focus',refreshIdentity);
  const timer=setInterval(()=>{if(document.visibilityState==='visible')refreshIdentity();},60000);
  return ()=>{cancelled=true;window.removeEventListener('focus',refreshIdentity);clearInterval(timer);};
 },[user?.id,user?.rol]);
 if(checkingSession)return <main className="store-main"><ContentSkeleton label="Verificando sesión"/></main>;
 if(!user||user.rol==='CLIENTE')return <Storefront user={user} page={page} setPage={setPage} onLogout={logout} onRequestLogin={()=>setShowLogin(true)} onSessionExpired={()=>{logout();setShowLogin(true);}} orders={user?<Orders rol={user.rol}/>:null} authDialog={showLogin?<Login onLogin={login} onClose={()=>setShowLogin(false)}/>:null}/>;
 const allowed=nav.filter(n=>n.roles.includes(user.rol));
 const workspace=roleDetails[user.rol]||roleDetails.ADMINISTRADOR;
 const WorkspaceIcon=workspace.icon;
 const shortcut=allowed.find(item=>item.key===workspace.action);
 const currentPage=allowed.find(item=>item.key===page)?.key ?? initialPage(user.rol);
 return <div className="shell workspace-shell" data-role={user.rol}>
   <aside className="sidebar">
     <div className="brand"><span className="mark">P₂</span> Factory</div>
     <nav aria-label="Módulos de trabajo">
       {allowed.map(({key,label,icon:Icon})=><button key={key} className={'nav-link '+(currentPage===key?'active':'')} aria-label={label} aria-current={currentPage===key?'page':undefined} title={label} onClick={()=>setPage(key)}><Icon size={20}/>{label}</button>)}
     </nav>
     <div className="side-footer"><div className="side-location"><Store size={17}/> Sucursal Antofagasta</div></div>
   </aside>
   <div className="content">
     <header className="topbar">
       <div className="workspace-breadcrumb"><span>Sucursal Antofagasta</span><ChevronRight size={15}/><b>{roleName[user.rol]}</b></div>
       <div className="right-head">
         <div className="avatar" aria-hidden="true">{user.nombre.slice(0,1)}</div>
         <b>{user.nombre}</b>
         <button type="button" className="workspace-logout" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={19}/></button>
       </div>
     </header>
     <main>
       <section className="workspace-welcome">
         <div>
           <h2>{workspace.title}</h2>
           <p>{workspace.description}</p>
           {shortcut&&shortcut.key!==currentPage&&<button type="button" className="workspace-shortcut" onClick={()=>setPage(shortcut.key)}>{shortcut.label}<ChevronRight size={17}/></button>}
         </div>
         <div className="workspace-emblem" aria-hidden="true"><WorkspaceIcon size={48}/></div>
       </section>
       <div className="workspace-module" key={currentPage}>
         {currentPage==='inicio'&&<Dashboard/>}
         {currentPage==='asistido'&&<Commerce online assisted/>}
         {currentPage==='venta'&&<Commerce online={false}/>}
         {currentPage==='pedidos'&&<Orders rol={user.rol}/>}
         {currentPage==='inventario'&&<Inventory rol={user.rol}/>}
         {currentPage==='reposiciones'&&<Restock rol={user.rol}/>}
         {currentPage==='usuarios'&&<UsersPage currentUserId={user.id}/>}
       </div>
     </main>
   </div>
 </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
