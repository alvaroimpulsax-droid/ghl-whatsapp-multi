const Agent = require('../models/Agent');
const WhatsAppSession = require('../models/WhatsAppSession');
const RoutingService = require('../services/routingService');
const logger = require('../config/logger');

class AgentController {
  /**
   * Lista todos los agentes
   * GET /agents
   */
  static async list(req, res) {
    try {
      const agents = await Agent.findAll();
      return res.json({ agents });
    } catch (error) {
      logger.error('Error listando agentes:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Obtiene un agente por ID
   * GET /agents/:id
   */
  static async get(req, res) {
    try {
      const { id } = req.params;

      const agent = await Agent.findById(id);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      return res.json({ agent });
    } catch (error) {
      logger.error('Error obteniendo agente:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Crea un nuevo agente
   * POST /agents
   * Body: { ghlUserId, name, email, whatsappSessionId?, isDefault? }
   */
  static async create(req, res) {
    try {
      const { ghlUserId, name, email, whatsappSessionId, isDefault } = req.body;

      if (!ghlUserId) {
        return res.status(400).json({ error: 'ghlUserId es requerido' });
      }

      // Verificar si ya existe
      const existing = await Agent.findByGhlUserId(ghlUserId);
      if (existing) {
        return res.status(409).json({ error: 'El agente ya existe' });
      }

      // Verificar que la sesion existe si se proporciona
      if (whatsappSessionId) {
        const session = await WhatsAppSession.findById(whatsappSessionId);
        if (!session) {
          return res.status(400).json({ error: 'Sesion de WhatsApp no encontrada' });
        }
      }

      const agent = await Agent.create({
        ghlUserId,
        name,
        email,
        whatsappSessionId,
        isDefault: isDefault || false,
      });

      logger.info(`Agente creado: ${name} (${ghlUserId})`);

      return res.status(201).json({ agent });
    } catch (error) {
      logger.error('Error creando agente:', error);
      return res.status(500).json({ error: 'Error creando agente' });
    }
  }

  /**
   * Actualiza un agente
   * PUT /agents/:id
   */
  static async update(req, res) {
    try {
      const { id } = req.params;
      const { name, email, whatsappSessionId, isDefault } = req.body;

      const agent = await Agent.findById(id);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      // Verificar sesion si se proporciona
      if (whatsappSessionId !== undefined && whatsappSessionId !== null) {
        const session = await WhatsAppSession.findById(whatsappSessionId);
        if (!session) {
          return res.status(400).json({ error: 'Sesion de WhatsApp no encontrada' });
        }
      }

      const updated = await Agent.update(id, {
        name,
        email,
        whatsappSessionId,
        isDefault,
      });

      return res.json({ agent: updated });
    } catch (error) {
      logger.error('Error actualizando agente:', error);
      return res.status(500).json({ error: 'Error actualizando agente' });
    }
  }

  /**
   * Asigna una sesion de WhatsApp a un agente
   * POST /agents/:id/assign
   * Body: { sessionId } o { sessionName }
   */
  static async assignSession(req, res) {
    try {
      const { id } = req.params;
      const { sessionId, sessionName } = req.body;

      const agent = await Agent.findById(id);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      // Buscar sesion por ID o nombre
      let session = null;
      if (sessionId) {
        session = await WhatsAppSession.findById(sessionId);
      } else if (sessionName) {
        session = await WhatsAppSession.findByName(sessionName);
      } else {
        return res.status(400).json({ error: 'Se requiere sessionId o sessionName' });
      }

      if (!session) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      // Asignar
      const updated = await Agent.assignSession(id, session.id);

      logger.info(`Sesion ${session.session_name} asignada al agente ${agent.name}`);

      return res.json({
        success: true,
        agent: {
          ...updated,
          session_name: session.session_name,
          phone_number: session.phone_number,
        },
      });
    } catch (error) {
      logger.error('Error asignando sesion:', error);
      return res.status(500).json({ error: 'Error asignando sesion' });
    }
  }

  /**
   * Remueve la sesion asignada a un agente
   * DELETE /agents/:id/assign
   */
  static async unassignSession(req, res) {
    try {
      const { id } = req.params;

      const agent = await Agent.findById(id);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      await Agent.assignSession(id, null);

      logger.info(`Sesion removida del agente ${agent.name}`);

      return res.json({
        success: true,
        message: 'Sesion desasignada',
      });
    } catch (error) {
      logger.error('Error desasignando sesion:', error);
      return res.status(500).json({ error: 'Error desasignando sesion' });
    }
  }

  /**
   * Elimina un agente
   * DELETE /agents/:id
   */
  static async delete(req, res) {
    try {
      const { id } = req.params;

      const agent = await Agent.findById(id);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      await Agent.delete(id);

      logger.info(`Agente eliminado: ${agent.name}`);

      return res.json({
        success: true,
        message: 'Agente eliminado',
      });
    } catch (error) {
      logger.error('Error eliminando agente:', error);
      return res.status(500).json({ error: 'Error eliminando agente' });
    }
  }

  /**
   * Busca un agente por su GHL User ID
   * GET /agents/ghl/:ghlUserId
   */
  static async getByGhlUserId(req, res) {
    try {
      const { ghlUserId } = req.params;

      const agent = await Agent.findByGhlUserId(ghlUserId);
      if (!agent) {
        return res.status(404).json({ error: 'Agente no encontrado' });
      }

      return res.json({ agent });
    } catch (error) {
      logger.error('Error buscando agente por GHL ID:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Obtiene estadisticas de routing
   * GET /agents/stats
   */
  static async getStats(req, res) {
    try {
      const stats = await RoutingService.getRoutingStats();
      return res.json({ stats });
    } catch (error) {
      logger.error('Error obteniendo estadisticas:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }
}

module.exports = AgentController;
