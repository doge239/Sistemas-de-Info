import {useState} from 'react';
import {Store, Truck, MapPin, Phone, User, AlertTriangle, CheckCircle2, ArrowLeft} from 'lucide-react';
import {patch, money, errMsg} from './api';
import {usePagedResource, Pagination} from './pagination';
import {ContentSkeleton} from './loading';

const orderStates = {
  PENDIENTE: ['Pendiente', 'amber'],
  PREPARANDO: ['En preparación', 'amber'],
  LISTO: ['Listo', 'green'],
  EN_DESPACHO: ['En despacho', 'blue'],
  ENTREGADA: ['Entregado', 'green'],
  CANCELADA: ['Cancelado', 'red'],
};
const dateFormat = new Intl.DateTimeFormat('es-CL', {dateStyle: 'medium', timeZone: 'America/Santiago'});

function OrderStatus({order}) {
  const [label, color] = orderStates[order.estado] ?? [order.estado, ''];
  const detail = order.tipo_entrega === 'DOMICILIO' ? 'para despacho' : 'para retiro';
  return <span className={'pill ' + color}>{order.estado === 'LISTO' ? label + ' ' + detail : label}</span>;
}

function OrderDelivery({order}) {
  const home = order.tipo_entrega === 'DOMICILIO';
  const address = order.datos_entrega;
  return <div className="order-delivery">
    <span className={'delivery-type ' + (home ? 'home-delivery' : '')}>
      {home ? <Truck size={17}/> : <Store size={17}/>}
      {home ? 'Envío a domicilio' : 'Retiro en sucursal'}
    </span>
    {home ? (address ? <details className="delivery-details">
      <summary>Ver datos de entrega</summary>
      <div>
        <p><User size={15}/><span>{address.destinatario}</span></p>
        <p><Phone size={15}/><span>{address.telefono}</span></p>
        <p><MapPin size={15}/><span>{address.direccion}<br/>{address.comuna}, {address.region}</span></p>
        {address.referencia && <p>Referencia: {address.referencia}</p>}
        <small>Costo y fecha de envío por coordinar.</small>
      </div>
    </details> : <small className="pickup-branch">Sin datos de entrega registrados</small>) : <small className="pickup-branch">Sucursal Antofagasta</small>}
  </div>;
}

function WarehouseActions({order, disabled, onChange}) {
  const home = order.tipo_entrega === 'DOMICILIO';
  const nextAction = {
    PENDIENTE: ['PREPARANDO', 'Preparar'],
    PREPARANDO: ['LISTO', home ? 'Listo para despacho' : 'Listo para retiro'],
    LISTO: home ? ['EN_DESPACHO', 'Despachar'] : ['ENTREGADA', 'Entregar'],
    EN_DESPACHO: home ? ['ENTREGADA', 'Confirmar entrega'] : null,
  }[order.estado];
  const canCancel = ['PENDIENTE', 'PREPARANDO', 'LISTO'].includes(order.estado);
  if (!nextAction && !canCancel) return <span className="muted">Finalizado</span>;
  return <div className="row-actions">
    {nextAction && <button disabled={disabled} onClick={() => onChange(order, nextAction[0])}>{nextAction[1]}</button>}
    {canCancel && <button className="danger" disabled={disabled} onClick={() => onChange(order, 'CANCELADA')}>Cancelar</button>}
  </div>;
}

export default function Orders({rol, onContinueShopping}) {
  const isClient = rol === 'CLIENTE';
  const canOperate = rol === 'BODEGA';
  const [view, setView] = useState(isClient ? '' : 'activos');
  const resource = usePagedResource(isClient ? '/pedidos/mios' : '/pedidos', {vista: view});
  const [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(null);
  async function change(order, estado) {
    setBusy(order.id); setError(''); setMessage('');
    try {
      await patch('/pedidos/' + order.id + '/estado', {estado});
      setMessage('Pedido #' + order.id + ' actualizado: ' + orderStates[estado][0].toLowerCase());
      resource.reload();
    } catch (e) { setError(errMsg(e)); } finally { setBusy(null); }
  }
  const empty = view === 'activos' ? 'No hay pedidos en curso.' : view === 'finalizados' ? 'Aún no hay pedidos finalizados.' : 'Todavía no hay pedidos para mostrar.';
  return <section className={isClient ? 'store-history' : 'staff-orders'}>
    <div className="page-title store-history-title">
      <h1>{isClient ? 'Mis pedidos' : canOperate ? 'Preparación y entregas' : 'Pedidos online'}</h1>
      {isClient && <button type="button" className="workspace-action" onClick={onContinueShopping}><ArrowLeft size={17}/> Volver a la tienda</button>}
    </div>
    {message && <div className="message ok" role="status"><CheckCircle2 size={18}/>{message}</div>}
    {(error || resource.error) && <div className="message error" role="alert"><AlertTriangle size={18}/>{error || resource.error}</div>}
    <div className="work-filters" role="group" aria-label="Filtrar pedidos">
      {[['', 'Todos'], ['activos', 'En curso'], ['finalizados', 'Finalizados']].map(([value, label]) => (
        <button type="button" key={value} aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>
      ))}
    </div>
    {resource.loading ? <ContentSkeleton label="Cargando pedidos"/> : resource.error ? null : <>
      {resource.items.length === 0 ? <div className="store-history-empty"><p>{empty}</p></div> : isClient ? (
        <ul className="store-history-list">
          {resource.items.map(order => <li key={order.id}>
            <div className="store-history-heading">
              <div><h2>Pedido #{order.id}</h2><time dateTime={order.creado_en}>{dateFormat.format(new Date(order.creado_en))}</time></div>
              <OrderStatus order={order}/>
            </div>
            <div className="store-history-summary">
              <OrderDelivery order={order}/>
              <div><small>Total productos</small><strong>{money(order.total)}</strong></div>
            </div>
          </li>)}
        </ul>
      ) : (
        <div className="card orders-card"><div className="table-wrap"><table>
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Fecha</th><th>Productos</th><th>Total productos</th><th>Entrega</th><th>Estado</th>{canOperate && <th>Acciones</th>}</tr></thead>
          <tbody>{resource.items.map(order => <tr key={order.id}>
            <td><b>#{order.id}</b></td><td>{order.cliente || 'Cliente de demostración'}</td>
            <td>{dateFormat.format(new Date(order.creado_en))}</td>
            <td>{order.productos?.length ? <ul className="order-products">
              {order.productos.map(product => <li key={product.id}>
                <strong>{product.cantidad} × {product.nombre}</strong>
                <small>SKU {product.sku}</small>
              </li>)}
            </ul> : <span className="muted">Sin productos registrados</span>}</td>
            <td>{money(order.total)}</td>
            <td><OrderDelivery order={order}/></td><td><OrderStatus order={order}/></td>
            {canOperate && <td><WarehouseActions order={order} disabled={busy !== null} onChange={change}/></td>}
          </tr>)}</tbody>
        </table></div></div>
      )}
      <Pagination resource={resource} label="pedidos"/>
    </>}
  </section>;
}
