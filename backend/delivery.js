// =============================================================================
// delivery.js · REGLAS DEL PEDIDO ONLINE
// -----------------------------------------------------------------------------
// Tiene dos funciones que usa app.js:
//   deliveryFor      → valida la modalidad de entrega (retiro o domicilio)
//   nextOrderStates  → dice a qué estados puede pasar un pedido (no se pueden saltar)
// =============================================================================


// Función de ayuda: crea un error con código 400 ("datos inválidos") y lo lanza.
// "Lanzar" (throw) un error detiene lo que se estaba haciendo y avisa del problema.
function invalid(message) {
  const error = new Error(message);  // Crea el error con el mensaje
  error.status = 400;                // Le asigna el código HTTP 400
  throw error;                       // Lo lanza (detiene la operación)
}


// -----------------------------------------------------------------------------
// deliveryFor(body, channel)
//   body    → los datos que mandó el navegador
//   channel → 'PRESENCIAL' u 'ONLINE'
// Devuelve un objeto {tipo, datos} con la modalidad de entrega.
// "export" significa que otros archivos (app.js) pueden usar esta función.
// -----------------------------------------------------------------------------
export function deliveryFor(body, channel) {

  // Si NO es online (o sea, es venta presencial), no hay entrega: devuelve vacío.
  if (channel !== 'ONLINE') {
    return {tipo: null, datos: null};
  }

  // Si el navegador no mandó tipo de entrega, se usa retiro en sucursal por defecto.
  let tipo;
  if (body.tipo_entrega === undefined) {
    tipo = 'RETIRO_SUCURSAL';
  } else {
    tipo = body.tipo_entrega;
  }

  // Solo se aceptan estas dos opciones. Cualquier otra → error 400.
  if (!['RETIRO_SUCURSAL', 'DOMICILIO'].includes(tipo)) {
    invalid('Selecciona retiro en sucursal o envío a domicilio');
  }

  // Todo bien: devuelve la modalidad. "datos" queda vacío porque
  // el prototipo todavía no pide dirección de envío.
  return {tipo, datos: null};
}


// -----------------------------------------------------------------------------
// nextOrderStates(order)
//   order → el pedido, con su estado actual y su tipo de entrega
// Devuelve la LISTA de estados a los que el pedido puede pasar.
// app.js revisa que el estado nuevo esté en esta lista; si no está → error 409.
//
// Máquina de estados del flujo B:
//   PENDIENTE   → PREPARANDO o CANCELADA
//   PREPARANDO  → LISTO o CANCELADA
//   LISTO       → ENTREGADA (retiro) / EN_DESPACHO (domicilio), o CANCELADA
//   EN_DESPACHO → ENTREGADA (solo domicilio)
//   ENTREGADA / CANCELADA → ninguno (el pedido ya terminó)
// -----------------------------------------------------------------------------
export function nextOrderStates(order) {

  // ¿El pedido es con envío a domicilio? (true = sí, false = retiro en sucursal)
  const esDomicilio = order.tipo_entrega === 'DOMICILIO';

  // Tabla: para cada estado actual, a qué estados puede avanzar
  const transiciones = {
    PENDIENTE:   ['PREPARANDO', 'CANCELADA'],
    PREPARANDO:  ['LISTO', 'CANCELADA'],
    LISTO:       [esDomicilio ? 'EN_DESPACHO' : 'ENTREGADA', 'CANCELADA'],  // Depende de la modalidad
    EN_DESPACHO: esDomicilio ? ['ENTREGADA'] : [],                          // Solo existe en domicilio
  };

  // Busca el estado actual en la tabla. Si no está (ENTREGADA o CANCELADA),
  // devuelve una lista vacía: ya no puede cambiar.
  return transiciones[order.estado] || [];
}
