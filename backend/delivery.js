function invalid(message) { const error = new Error(message); error.status = 400; throw error; }

export function deliveryFor(body, channel) {
  if (channel !== 'ONLINE') return {tipo: null, datos: null};
  const tipo = body.tipo_entrega === undefined ? 'RETIRO_SUCURSAL' : body.tipo_entrega;
  if (!['RETIRO_SUCURSAL', 'DOMICILIO'].includes(tipo)) invalid('Selecciona retiro en sucursal o envío a domicilio');
  if (tipo === 'RETIRO_SUCURSAL') return {tipo, datos: null};

  const address = body.datos_entrega;
  if (!address || typeof address !== 'object' || Array.isArray(address)) {
    invalid('Completa los datos de entrega a domicilio');
  }
  const fields = [
    ['destinatario', 'el nombre del destinatario', 100],
    ['telefono', 'el teléfono', 30],
    ['direccion', 'la dirección', 200],
    ['comuna', 'la comuna', 100],
    ['region', 'la región', 100],
  ];
  const datos = {};
  for (const [key, label, max] of fields) {
    const value = typeof address[key] === 'string' ? address[key].trim() : '';
    if (!value || value.length > max) invalid(`Ingresa ${label} (máximo ${max} caracteres)`);
    datos[key] = value;
  }
  const digits = datos.telefono.replace(/\D/g, '');
  if (!/^\+?[\d ().-]+$/.test(datos.telefono) || digits.length < 7 || digits.length > 15) {
    invalid('Ingresa un teléfono válido de 7 a 15 dígitos');
  }
  if (address.referencia !== undefined) {
    if (typeof address.referencia !== 'string' || address.referencia.trim().length > 200) {
      invalid('Ingresa una referencia de hasta 200 caracteres');
    }
    const referencia = address.referencia.trim();
    if (referencia) datos.referencia = referencia;
  }
  return {tipo, datos};
}

export function nextOrderStates(order) {
  return {PENDIENTE: ['PREPARANDO', 'CANCELADA'], PREPARANDO: ['LISTO', 'CANCELADA'],
    LISTO: [order.tipo_entrega === 'DOMICILIO' ? 'EN_DESPACHO' : 'ENTREGADA', 'CANCELADA'],
    EN_DESPACHO: order.tipo_entrega === 'DOMICILIO' ? ['ENTREGADA'] : [],
  }[order.estado] || [];
}
