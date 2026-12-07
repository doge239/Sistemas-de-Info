import {AlertTriangle, ArrowLeft} from 'lucide-react';
import {money} from './api';
import {ContentSkeleton} from './loading';
import {Pagination, usePagedResource} from './pagination';

const saleDate = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Santiago',
});
const paymentLabels = {
  EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', OTRO: 'Otro',
};

export default function SalesHistory({onBack}) {
  const resource = usePagedResource('/ventas/mias');

  return <section className="store-history" aria-labelledby="sales-title">
    <div className="page-title store-history-title">
      <h1 id="sales-title">Mis ventas</h1>
      <button type="button" className="workspace-action" onClick={onBack}><ArrowLeft size={17}/> Volver a la tienda</button>
    </div>
    {resource.loading ? <ContentSkeleton label="Cargando ventas"/> : resource.error ? (
      <div className="message error" role="alert"><AlertTriangle size={18}/>{resource.error}<button type="button" className="workspace-action" onClick={resource.reload}>Reintentar</button></div>
    ) : resource.items.length === 0 ? (
      <div className="store-history-empty"><p>Aún no has registrado ventas presenciales.</p></div>
    ) : <>
      <ul className="store-history-list">
        {resource.items.map(sale => <li key={sale.id}>
          <div className="store-history-heading">
            <div><h2>Venta #{sale.id}</h2><time dateTime={sale.creado_en}>{saleDate.format(new Date(sale.creado_en))}</time></div>
            <div><small>Total</small><strong>{money(sale.total)}</strong></div>
          </div>
          <div className="store-history-summary">Medio de pago · {paymentLabels[sale.metodo_pago] ?? 'Sin registro'}</div>
        </li>)}
      </ul>
      <Pagination resource={resource} label="ventas"/>
    </>}
  </section>;
}
