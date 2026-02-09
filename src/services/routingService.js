const Agent = require('../models/Agent');
const WhatsAppSession = require('../models/WhatsAppSession');
const logger = require('../config/logger');

class RoutingService {
  /**
   * Determina que sesion de WhatsApp usar basandose en el agente asignado
   *
   * Logica de routing:
   * 1. Si hay un agente asignado con sesion -> usar esa sesion
   * 2. Si no hay agente o no tiene sesion -> usar agente por defecto
   * 3. Si no hay agente por defecto -> usar sesion 'default'
   * 4. Si nada funciona -> error
   */
  static async getSessionForContact({ ghlUserId, ghlUserEmail }) {
    try {
      let agent = null;
      let session = null;

      // 1. Buscar agente por GHL user ID
      if (ghlUserId) {
        agent = await Agent.findByGhlUserId(ghlUserId);
        logger.debug(`Buscando agente por user ID: ${ghlUserId}`, { found: !!agent });
      }

      // 2. Si el agente tiene sesion asignada, usarla
      if (agent && agent.whatsapp_session_id) {
        session = await WhatsAppSession.findById(agent.whatsapp_session_id);

        if (session && session.status === 'WORKING') {
          logger.info(`Usando sesion ${session.session_name} del agente ${agent.name}`);
          return {
            session,
            agent,
            routingMethod: 'agent_assigned',
          };
        } else {
          logger.warn(`Sesion del agente ${agent.name} no esta activa: ${session?.status}`);
        }
      }

      // 3. Buscar agente por defecto
      const defaultAgent = await Agent.findDefault();
      if (defaultAgent && defaultAgent.whatsapp_session_id) {
        session = await WhatsAppSession.findById(defaultAgent.whatsapp_session_id);

        if (session && session.status === 'WORKING') {
          logger.info(`Usando sesion por defecto ${session.session_name} del agente ${defaultAgent.name}`);
          return {
            session,
            agent: defaultAgent,
            routingMethod: 'default_agent',
          };
        }
      }

      // 4. Usar sesion 'default' directamente
      session = await WhatsAppSession.findByName('default');
      if (session && session.status === 'WORKING') {
        logger.info('Usando sesion default global');
        return {
          session,
          agent: null,
          routingMethod: 'default_session',
        };
      }

      // 5. Buscar cualquier sesion activa como ultimo recurso
      const allSessions = await WhatsAppSession.findAll();
      const activeSession = allSessions.find(s => s.status === 'WORKING');

      if (activeSession) {
        logger.warn(`Usando sesion fallback: ${activeSession.session_name}`);
        return {
          session: activeSession,
          agent: null,
          routingMethod: 'fallback',
        };
      }

      // 6. No hay sesiones disponibles
      logger.error('No hay sesiones de WhatsApp activas disponibles');
      return {
        session: null,
        agent: null,
        routingMethod: 'none',
        error: 'No hay sesiones de WhatsApp activas',
      };
    } catch (error) {
      logger.error('Error en routing service:', error);
      throw error;
    }
  }

  /**
   * Encuentra el agente asociado a una sesion
   * Util para mensajes entrantes
   */
  static async getAgentForSession(sessionName) {
    try {
      const session = await WhatsAppSession.findByName(sessionName);
      if (!session) {
        return null;
      }

      const agents = await Agent.findBySessionId(session.id);
      return agents.length > 0 ? agents[0] : null;
    } catch (error) {
      logger.error('Error buscando agente para sesion:', error);
      throw error;
    }
  }

  /**
   * Obtiene estadisticas de routing
   */
  static async getRoutingStats() {
    try {
      const sessions = await WhatsAppSession.findAll();
      const agents = await Agent.findAll();

      const activeSessions = sessions.filter(s => s.status === 'WORKING');
      const agentsWithSession = agents.filter(a => a.whatsapp_session_id);
      const unassignedSessions = sessions.filter(
        s => !agents.some(a => a.whatsapp_session_id === s.id)
      );

      return {
        totalSessions: sessions.length,
        activeSessions: activeSessions.length,
        totalAgents: agents.length,
        agentsWithSession: agentsWithSession.length,
        agentsWithoutSession: agents.length - agentsWithSession.length,
        unassignedSessions: unassignedSessions.length,
      };
    } catch (error) {
      logger.error('Error obteniendo stats de routing:', error);
      throw error;
    }
  }
}

module.exports = RoutingService;
