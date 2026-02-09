require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const routes = require('./routes');
const logger = require('./config/logger');

const app = express();
const PORT = process.env.PORT || 4000;

// ===================
// Middlewares
// ===================

// Seguridad (configurado para permitir iframe en GHL)
app.use(helmet({
  contentSecurityPolicy: false, // Desactivar para permitir carga en iframe
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  frameguard: false, // Permitir iframe
}));

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Webhook-Secret', 'X-Location-Id'],
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 200,
  message: { error: 'Demasiadas peticiones, intenta mas tarde' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    return req.path.startsWith('/webhook/') || req.path.startsWith('/oauth/');
  },
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging (solo en desarrollo o para rutas API)
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/oauth') || req.path.startsWith('/webhook')) {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info(`${req.method} ${req.path}`, {
        status: res.statusCode,
        duration: `${duration}ms`,
      });
    });
  }
  next();
});

// ===================
// API Routes
// ===================
app.use('/', routes);

// ===================
// Frontend estático (para producción)
// ===================
const publicPath = path.join(__dirname, '..', 'public');
app.use(express.static(publicPath));

// SPA fallback - todas las rutas no-API sirven el frontend
app.get('*', (req, res, next) => {
  // Si es una ruta de API, pasar al siguiente handler
  if (req.path.startsWith('/api') ||
      req.path.startsWith('/oauth') ||
      req.path.startsWith('/webhook') ||
      req.path.startsWith('/health') ||
      req.path.startsWith('/actions') ||
      req.path.startsWith('/sessions') ||
      req.path.startsWith('/agents') ||
      req.path.startsWith('/logs') ||
      req.path.startsWith('/test')) {
    return next();
  }

  // Servir el frontend
  const indexPath = path.join(publicPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      // Si no existe el frontend, mostrar info de API
      res.json({
        name: 'GHL WhatsApp Multi-Number Plugin',
        version: '1.0.0',
        status: 'running',
        frontend: 'not built',
        message: 'Run "npm run build" in /client to build the frontend',
        api: {
          health: '/health',
          docs: '/api',
        },
      });
    }
  });
});

// 404 handler para API
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint no encontrado',
    path: req.path,
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Error no manejado:', err);

  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Error interno del servidor'
      : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
});

// ===================
// Start Server
// ===================
app.listen(PORT, '0.0.0.0', () => {
  logger.info(`Servidor iniciado en puerto ${PORT}`);
  logger.info(`Entorno: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`WAHA URL: ${process.env.WAHA_URL || 'http://localhost:3000'}`);
  logger.info(`App URL: ${process.env.APP_URL || `http://localhost:${PORT}`}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM recibido, cerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT recibido, cerrando servidor...');
  process.exit(0);
});

module.exports = app;
