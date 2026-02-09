const { Pool } = require('pg');
const logger = require('./logger');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('connect', () => {
  logger.info('Conexion a PostgreSQL establecida');
});

pool.on('error', (err) => {
  logger.error('Error inesperado en PostgreSQL:', err);
  process.exit(-1);
});

const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug(`Query ejecutada en ${duration}ms`, { text, rows: res.rowCount });
    return res;
  } catch (error) {
    logger.error('Error en query:', { text, error: error.message });
    throw error;
  }
};

const getClient = () => pool.connect();

module.exports = {
  query,
  getClient,
  pool,
};
