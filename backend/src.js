// =============================================================================
// src.js · ARRANQUE DEL SERVIDOR
// -----------------------------------------------------------------------------
// Este es el archivo que se ejecuta con "npm start".
// Su trabajo es: leer la configuración, conectarse a la base de datos
// y encender la API (que está definida en app.js).
// =============================================================================

// Lee el archivo .env y carga sus valores (DATABASE_URL, JWT_SECRET, etc.)
// para poder usarlos con process.env.NOMBRE
import 'dotenv/config';

// "pg" es la librería que permite a Node.js conversar con PostgreSQL
import pg from 'pg';

// Trae la función createApp desde app.js (ahí están las 26 rutas)
import {createApp} from './app.js';


// --- 1. Revisar que la configuración mínima exista ---------------------------
// process.env.DATABASE_URL → dirección de la base de datos
// process.env.JWT_SECRET   → clave secreta para firmar los tokens de sesión
// Si falta alguna, o la clave tiene menos de 24 caracteres, el servidor NO arranca.
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  console.error('Configura DATABASE_URL y un JWT_SECRET seguro en backend/.env');  // Muestra el error en la terminal
  process.exit(1);                                                                // Detiene el programa (1 = terminó con error)
}


// --- 2. Crear la conexión a PostgreSQL ---------------------------------------
// Un "Pool" es un grupo de conexiones abiertas que se reutilizan,
// en vez de abrir una conexión nueva en cada petición (es más rápido).
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,  // A qué base de datos conectarse
  max: 5,                                      // Máximo 5 conexiones abiertas al mismo tiempo
  connectionTimeoutMillis: 10000,              // Si no logra conectarse en 10 segundos, da error
  idleTimeoutMillis: 30000,                    // Cierra conexiones que lleven 30 segundos sin usarse
});


// --- 3. Crear la aplicación --------------------------------------------------
// Le pasa a app.js la conexión a la base de datos y la clave secreta.
// createApp devuelve la API lista, con todas sus rutas.
const app = createApp(db, process.env.JWT_SECRET);


// --- 4. Encender el servidor -------------------------------------------------
const port = Number(process.env.PORT) || 4000;      // Puerto: el del .env, o 4000 si no hay
const host = process.env.HOST || '127.0.0.1';       // Dirección: la del .env, o 127.0.0.1 (este mismo computador)

// Empieza a escuchar peticiones. Cuando está listo, muestra la dirección en la terminal.
app.listen(port, host, () => console.log(`PC Factory: http://${host}:${port}`));
