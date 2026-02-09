const express = require('express');
const router = express.Router();

const WebhookController = require('../controllers/webhookController');
const SessionController = require('../controllers/sessionController');
const AgentController = require('../controllers/agentController');
const OAuthController = require('../controllers/oauthController');
const CustomActionController = require('../controllers/customActionController');
const WahaService = require('../services/wahaService');
const MessageLog = require('../models/MessageLog');

// ===================
// Health Check
// ===================
router.get('/health', async (req, res) => {
  const wahaHealth = await WahaService.healthCheck();

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    waha: wahaHealth,
  });
});

// ===================
// OAuth (GHL Marketplace)
// ===================
router.get('/oauth/authorize', OAuthController.authorize);
router.get('/oauth/callback', OAuthController.callback);
router.post('/oauth/sso', OAuthController.ssoHandler);
router.post('/oauth/uninstall', OAuthController.uninstall);

// ===================
// Custom Actions (GHL Workflows)
// ===================
router.post('/actions/execute', CustomActionController.execute);
router.get('/actions/config', CustomActionController.getActionsConfig);

// ===================
// Webhooks
// ===================
router.post('/webhook/ghl', WebhookController.handleGhlWebhook);
router.post('/webhook/waha', WebhookController.handleWahaWebhook);

// ===================
// API Routes (protegidas por location)
// ===================
const apiRouter = express.Router();

// Middleware para extraer locationId
apiRouter.use((req, res, next) => {
  const locationId = req.headers['x-location-id'] || req.query.locationId;
  req.locationId = locationId;
  next();
});

// Sessions
apiRouter.get('/sessions', SessionController.list);
apiRouter.get('/sessions/:name', SessionController.get);
apiRouter.post('/sessions', SessionController.create);
apiRouter.get('/sessions/:name/qr', SessionController.getQR);
apiRouter.post('/sessions/:name/start', SessionController.start);
apiRouter.post('/sessions/:name/stop', SessionController.stop);
apiRouter.delete('/sessions/:name', SessionController.delete);
apiRouter.post('/sessions/sync', SessionController.sync);

// Agents
apiRouter.get('/agents', AgentController.list);
apiRouter.get('/agents/stats', AgentController.getStats);
apiRouter.get('/agents/ghl/:ghlUserId', AgentController.getByGhlUserId);
apiRouter.get('/agents/:id', AgentController.get);
apiRouter.post('/agents', AgentController.create);
apiRouter.put('/agents/:id', AgentController.update);
apiRouter.post('/agents/:id/assign', AgentController.assignSession);
apiRouter.delete('/agents/:id/assign', AgentController.unassignSession);
apiRouter.delete('/agents/:id', AgentController.delete);

// Message Logs
apiRouter.get('/logs', async (req, res) => {
  try {
    const { session, contact, limit = 100 } = req.query;

    let logs;
    if (session) {
      logs = await MessageLog.findBySession(session, parseInt(limit));
    } else if (contact) {
      logs = await MessageLog.findByContactId(contact, parseInt(limit));
    } else {
      const db = require('../config/database');
      const result = await db.query(
        `SELECT * FROM message_logs ORDER BY created_at DESC LIMIT $1`,
        [parseInt(limit)]
      );
      logs = result.rows;
    }

    return res.json({ logs });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

apiRouter.get('/logs/stats', async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const stats = await MessageLog.getStats(parseInt(days));
    return res.json({ stats });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Test
apiRouter.post('/test/send', async (req, res) => {
  try {
    const { phone, message, session } = req.body;

    if (!phone || !message) {
      return res.status(400).json({ error: 'phone y message son requeridos' });
    }

    let sessionName = session;
    if (!sessionName) {
      const RoutingService = require('../services/routingService');
      const routing = await RoutingService.getSessionForContact({});
      if (!routing.session) {
        return res.status(503).json({ error: 'No hay sesiones activas' });
      }
      sessionName = routing.session.session_name;
    }

    const result = await WahaService.sendTextMessage(sessionName, phone, message);

    return res.json({
      success: true,
      messageId: result.id,
      session: sessionName,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Montar API router
router.use('/api', apiRouter);

// También mantener rutas sin /api para compatibilidad
router.use('/', apiRouter);

module.exports = router;
