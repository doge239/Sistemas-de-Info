// =============================================================================
// pagination.js · PAGINACIÓN DE LAS LISTAS
// -----------------------------------------------------------------------------
// En vez de devolver miles de filas de una vez, las listas se entregan por
// páginas (por ejemplo, 10 productos por página). Lo usan todas las listas:
// productos, inventario, pedidos, movimientos, reposiciones, usuarios, etc.
//
//   pagination → lee y valida qué página se pidió
//   readPage   → ejecuta la consulta de esa página y cuenta el total
// =============================================================================


// -----------------------------------------------------------------------------
// pagination(query)
//   query → los parámetros de la URL. Ejemplo: /api/productos?page=2&pageSize=10
//           → query = {page: '2', pageSize: '10'}
// Devuelve {page, pageSize, offset}.
// -----------------------------------------------------------------------------
export function pagination(query = {}) {          // "= {}" → si no llega nada, usa un objeto vacío

  // Función de ayuda: convierte el texto de la URL en número.
  //   - Si el valor no viene → usa el valor por defecto (fallback)
  //   - Si viene y son solo dígitos (ej. '2') → lo convierte en número (2)
  //   - Si viene con algo raro (ej. 'abc' o '-1') → NaN ("no es un número")
  function integer(value, fallback) {
    if (value === undefined) return fallback;
    if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);  // /^\d+$/ = "solo dígitos"
    return NaN;
  }

  const page = integer(query.page, 1);             // Página pedida (por defecto, la 1)
  const pageSize = integer(query.pageSize, 10);    // Filas por página (por defecto, 10)

  // Validar: página entre 1 y 1.000.000, y tamaño entre 1 y 50.
  // Number.isSafeInteger revisa que sea un número entero válido (y no NaN).
  const paginaValida = Number.isSafeInteger(page) && page >= 1 && page <= 1000000;
  const tamanoValido = Number.isSafeInteger(pageSize) && pageSize >= 1 && pageSize <= 50;

  if (!paginaValida || !tamanoValido) {
    const error = new Error('Paginación inválida: página positiva y tamaño entre 1 y 50');
    error.status = 400;                            // Código HTTP 400 = datos inválidos
    throw error;                                   // Detiene la operación
  }

  // offset = cuántas filas hay que saltar para llegar a esta página.
  // Ejemplo: página 3 con 10 por página → salta (3 − 1) × 10 = 20 filas.
  const offset = (page - 1) * pageSize;

  return {page, pageSize, offset};
}


// -----------------------------------------------------------------------------
// readPage(query, execute, opciones)
//   query    → parámetros de la URL (page, pageSize)
//   execute  → función para ejecutar SQL (en app.js se le pasa "q")
//   opciones:
//     sql      → la consulta que trae los datos (sin ORDER BY ni LIMIT)
//     countSql → la consulta que cuenta cuántas filas hay en total
//     params   → los valores para $1, $2... de las consultas
//     order    → cómo ordenar (ej. 'p.id' o 'creado_en DESC')
// Devuelve las filas de la página más la información para los botones
// "anterior / siguiente" del frontend.
// "async" significa que la función espera respuestas de la base de datos.
// -----------------------------------------------------------------------------
export async function readPage(query, execute, {sql, countSql, params = [], order}) {

  // 1) Saber qué página se pidió
  const {page, pageSize, offset} = pagination(query);

  // 2) Armar la consulta final agregando orden, límite y salto.
  //    Los números de LIMIT y OFFSET van como parámetros ($n) para evitar inyección SQL.
  //    Si params tiene 2 valores, LIMIT será $3 y OFFSET será $4.
  const posLimit = params.length + 1;
  const posOffset = params.length + 2;
  const consultaDatos = `${sql} ORDER BY ${order} LIMIT $${posLimit} OFFSET $${posOffset}`;

  // 3) Ejecutar las dos consultas AL MISMO TIEMPO (Promise.all) para ir más rápido:
  //    - data  → las filas de esta página
  //    - count → el total de filas (para saber cuántas páginas hay)
  const [data, count] = await Promise.all([
    execute(consultaDatos, [...params, pageSize, offset]),   // "...params" = copia los valores y agrega 2 más
    execute(countSql, params),
  ]);

  // 4) Separar el total del resto de la respuesta del conteo.
  //    "summary" guarda otros conteos extra (ej. pendientes y aprobadas en reposiciones).
  const {total: rawTotal, ...summary} = count.rows[0];
  const total = Number(rawTotal);                             // PostgreSQL lo entrega como texto; se pasa a número

  // 5) Devolver todo junto
  return {
    items: data.rows,                                         // Las filas de esta página
    total,                                                    // Cuántas filas hay en total
    page,                                                     // Página actual
    pageSize,                                                 // Filas por página
    totalPages: Math.max(1, Math.ceil(total / pageSize)),     // Total de páginas (mínimo 1). ceil = redondear hacia arriba
    summary,                                                  // Conteos extra
  };
}
