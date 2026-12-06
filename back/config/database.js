const mysql = require('mysql2/promise');

let pool;

function getPool() {
  if (pool) {
    return pool;
  }

  const requiredValues = ['DB_HOST', 'DB_USER', 'DB_NAME'];
  const missingValues = requiredValues.filter((key) => !process.env[key]);

  if (missingValues.length > 0) {
    throw new Error(`Faltan variables de configuración MySQL: ${missingValues.join(', ')}`);
  }

  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: 'Z',
    dateStrings: true,
    supportBigNumbers: true,
    bigNumberStrings: true
  });

  return pool;
}

async function checkConnection() {
  await getPool().query('SELECT 1');
}

module.exports = { checkConnection, getPool };
