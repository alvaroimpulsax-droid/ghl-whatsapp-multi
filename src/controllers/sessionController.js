const WahaService = require('../services/wahaService');
const WhatsAppSession = require('../models/WhatsAppSession');
const logger = require('../config/logger');

class SessionController {
  /**
   * Lista todas las sesiones
   * GET /sessions
   */
  static async list(req, res) {
    try {
      // Obtener sesiones de la BD
      const dbSessions = await WhatsAppSession.findAll();

      // Obtener sesiones de WAHA para sincronizar status
      let wahaSessions = [];
      try {
        wahaSessions = await WahaService.getSessions();
      } catch (error) {
        logger.warn('No se pudo conectar a WAHA para sincronizar:', error.message);
      }

      // Combinar informacion
      const sessions = dbSessions.map(dbSession => {
        const wahaSession = wahaSessions.find(w => w.name === dbSession.session_name);
        return {
          ...dbSession,
          wahaStatus: wahaSession?.status || 'unknown',
          wahaEngine: wahaSession?.engine,
        };
      });

      return res.json({ sessions });
    } catch (error) {
      logger.error('Error listando sesiones:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Obtiene una sesion especifica
   * GET /sessions/:name
   */
  static async get(req, res) {
    try {
      const { name } = req.params;

      const dbSession = await WhatsAppSession.findByName(name);
      if (!dbSession) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      let wahaSession = null;
      try {
        wahaSession = await WahaService.getSession(name);
      } catch (error) {
        logger.warn(`No se pudo obtener info de WAHA para ${name}`);
      }

      return res.json({
        session: {
          ...dbSession,
          waha: wahaSession,
        },
      });
    } catch (error) {
      logger.error('Error obteniendo sesion:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Crea una nueva sesion
   * POST /sessions
   * Body: { name: string, engine?: string }
   */
  static async create(req, res) {
    try {
      const { name, engine = 'NOWEB' } = req.body;

      if (!name) {
        return res.status(400).json({ error: 'El nombre es requerido' });
      }

      // Verificar si ya existe
      const existing = await WhatsAppSession.findByName(name);
      if (existing) {
        return res.status(409).json({ error: 'La sesion ya existe' });
      }

      // Crear en WAHA
      try {
        await WahaService.createSession(name, { engine });
      } catch (error) {
        // Si el error es porque ya existe en WAHA, continuar
        if (!error.response?.data?.message?.includes('already exists')) {
          throw error;
        }
      }

      // Crear en BD
      const session = await WhatsAppSession.create({
        sessionName: name,
        status: 'STARTING',
        engine,
      });

      logger.info(`Sesion ${name} creada`);

      // Obtener QR code si esta disponible
      let qrCode = null;
      try {
        await new Promise(resolve => setTimeout(resolve, 2000)); // Esperar que inicie
        qrCode = await WahaService.getQRCode(name);
      } catch (error) {
        logger.debug('QR aun no disponible');
      }

      return res.status(201).json({
        session,
        qrCode,
        message: 'Sesion creada. Escanea el codigo QR para conectar.',
      });
    } catch (error) {
      logger.error('Error creando sesion:', error);
      return res.status(500).json({ error: 'Error creando sesion' });
    }
  }

  /**
   * Obtiene el QR code de una sesion
   * GET /sessions/:name/qr
   */
  static async getQR(req, res) {
    try {
      const { name } = req.params;

      const session = await WhatsAppSession.findByName(name);
      if (!session) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      const qrData = await WahaService.getQRCode(name);

      return res.json({
        session: name,
        qr: qrData,
      });
    } catch (error) {
      logger.error('Error obteniendo QR:', error);

      if (error.response?.status === 404) {
        return res.status(400).json({
          error: 'QR no disponible',
          message: 'La sesion puede estar ya conectada o no iniciada',
        });
      }

      return res.status(500).json({ error: 'Error obteniendo QR' });
    }
  }

  /**
   * Inicia una sesion
   * POST /sessions/:name/start
   */
  static async start(req, res) {
    try {
      const { name } = req.params;

      const session = await WhatsAppSession.findByName(name);
      if (!session) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      await WahaService.startSession(name);
      await WhatsAppSession.updateStatus(name, 'STARTING');

      return res.json({
        success: true,
        message: `Sesion ${name} iniciada`,
      });
    } catch (error) {
      logger.error('Error iniciando sesion:', error);
      return res.status(500).json({ error: 'Error iniciando sesion' });
    }
  }

  /**
   * Detiene una sesion
   * POST /sessions/:name/stop
   */
  static async stop(req, res) {
    try {
      const { name } = req.params;

      const session = await WhatsAppSession.findByName(name);
      if (!session) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      await WahaService.stopSession(name);
      await WhatsAppSession.updateStatus(name, 'STOPPED');

      return res.json({
        success: true,
        message: `Sesion ${name} detenida`,
      });
    } catch (error) {
      logger.error('Error deteniendo sesion:', error);
      return res.status(500).json({ error: 'Error deteniendo sesion' });
    }
  }

  /**
   * Elimina una sesion
   * DELETE /sessions/:name
   */
  static async delete(req, res) {
    try {
      const { name } = req.params;

      // No permitir eliminar la sesion default
      if (name === 'default') {
        return res.status(400).json({ error: 'No se puede eliminar la sesion default' });
      }

      const session = await WhatsAppSession.findByName(name);
      if (!session) {
        return res.status(404).json({ error: 'Sesion no encontrada' });
      }

      // Eliminar de WAHA
      try {
        await WahaService.deleteSession(name);
      } catch (error) {
        logger.warn(`Error eliminando sesion de WAHA: ${error.message}`);
      }

      // Eliminar de BD
      await WhatsAppSession.delete(name);

      return res.json({
        success: true,
        message: `Sesion ${name} eliminada`,
      });
    } catch (error) {
      logger.error('Error eliminando sesion:', error);
      return res.status(500).json({ error: 'Error eliminando sesion' });
    }
  }

  /**
   * Sincroniza sesiones entre WAHA y BD
   * POST /sessions/sync
   */
  static async sync(req, res) {
    try {
      const wahaSessions = await WahaService.getSessions();
      const dbSessions = await WhatsAppSession.findAll();

      const synced = [];
      const created = [];

      for (const wahaSession of wahaSessions) {
        const dbSession = dbSessions.find(s => s.session_name === wahaSession.name);

        if (dbSession) {
          // Actualizar status
          if (dbSession.status !== wahaSession.status) {
            await WhatsAppSession.updateStatus(wahaSession.name, wahaSession.status);
            synced.push(wahaSession.name);
          }
        } else {
          // Crear en BD
          await WhatsAppSession.create({
            sessionName: wahaSession.name,
            status: wahaSession.status,
            engine: wahaSession.config?.engine || 'NOWEB',
          });
          created.push(wahaSession.name);
        }
      }

      return res.json({
        success: true,
        synced,
        created,
        totalWaha: wahaSessions.length,
        totalDb: dbSessions.length,
      });
    } catch (error) {
      logger.error('Error sincronizando sesiones:', error);
      return res.status(500).json({ error: 'Error sincronizando' });
    }
  }
}

module.exports = SessionController;
