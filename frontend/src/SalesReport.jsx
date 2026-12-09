import {useState} from 'react';
import {money} from './api';
import {ListSearch, Pagination, useDebounced, usePagedResource} from './pagination';

const channels = {PRESENCIAL: 'Presencial', ONLINE: 'Online'};
const saleDate = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Santiago',
});

export default function SalesReport() {
  const [channel, setChannel] = useState('');
  const [saleNumber, setSaleNumber] = useState('');
  const settledNumber = useDebounced(saleNumber.trim());
  const resource = usePagedResource('/ventas/detalle', {canal: channel, venta_id: settledNumber});
  const loading = resource.loading || saleNumber.trim() !== settledNumber;

  return <>
    <div className="page-title">
      <h1>Detalle de ventas</h1>
      <p>Ventas presenciales confirmadas y pedidos online entregados.</p>
    </div>
    <section className="card">
      <div className="work-filters" role="group" aria-label="Canal de venta">
        {Object.entries({'': 'Todos los canales', ...channels}).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={channel === value} onClick={() => setChannel(value)}>{label}</button>
        ))}
      </div>
      <ListSearch value={saleNumber} onChange={setSaleNumber} label="Buscar por número de venta" inputMode="numeric"/>
      <div className="table-wrap" aria-busy={loading}>
        <table className="sales-report-table" aria-label="Productos vendidos">
          <thead><tr>
            <th scope="col">Venta</th><th scope="col">Fecha</th><th scope="col">Canal</th>
            <th scope="col">Producto</th><th scope="col">Unidades</th>
            <th scope="col">Precio unitario</th><th scope="col">Subtotal</th>
          </tr></thead>
          <tbody>{!loading && resource.items.map(item => (
            <tr key={item.id}>
              <td>#{item.venta_id}</td>
              <td><time dateTime={item.creado_en}>{saleDate.format(new Date(item.creado_en))}</time></td>
              <td>{channels[item.canal]}</td>
              <td><b>{item.nombre}</b><br/><small>{item.sku}</small></td>
              <td>{item.cantidad}</td>
              <td>{money(item.precio_unitario)}</td>
              <td><b>{money(item.subtotal)}</b></td>
            </tr>
          ))}</tbody>
        </table>
        {loading ? <p className="empty" role="status">Cargando ventas…</p> : resource.error ? (
          <div className="message error" role="alert">
            {resource.error}<button type="button" className="workspace-action" onClick={resource.reload}>Reintentar</button>
          </div>
        ) : !resource.items.length && <p className="empty" role="status">No hay productos vendidos que coincidan con los filtros.</p>}
      </div>
      {!resource.error && <Pagination resource={{...resource, loading}} label="líneas de venta"/>}
    </section>
  </>;
}
