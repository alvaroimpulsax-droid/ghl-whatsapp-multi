const WahaService = require('../services/wahaService');
const RoutingService = require('../services/routingService');
const GhlService = require('../services/ghlService');
const MessageLog = require('../models/MessageLog');
const WhatsAppSession = require('../models/WhatsAppSession');
const logger = require('../config/logger');

class WebhookController {
  /**
   * Maneja webhooks entrantes de GoHighLevel
   * Endpoint: POST /webhook/ghl
   */
  static async handleGhlWebhook(req, res) {
    try {
      const payload = req.body;
      logger.info('Webhook GHL recibido:', { action: payload.action });

      // Validar webhook secret si esta configurado
      const webhookSecret = process.env.WEBHOOK_SECRET;
      if (webhookSecret) {
        const providedSecret = req.headers['x-webhook-secret'] || req.query.secret;
        if (providedSecret !== webhookSecret) {
          logger.warn('Webhook GHL rechazado: secret invalido');
          return res.status(401).json({ error: 'Unauthorized' });
        }
      }

      // Determinar la accion
      const { action } = payload;

      switch (action) {
        case 'send_whatsapp':
          return await WebhookController.handleSendWhatsApp(payload, res);

        case 'send_whatsapp_image':
          return await WebhookController.handleSendWhatsAppImage(payload, res);

        case 'send_whatsapp_file':
          return await WebhookController.handleSendWhatsAppFile(payload, res);

        default:
          // Si no hay action, asumir envio de mensaje de texto
          if (payload.contact && payload.message) {
            return await WebhookController.handleSendWhatsApp(payload, res);
          }
          return res.status(400).json({ error: 'Accion no soportada', action });
      }
    } catch (error) {
      logger.error('Error procesando webhook GHL:', error);
      return res.status(500).json({
        error: 'Error interno',
        message: error.message,
      });
    }
  }

  /**
   * Envia mensaje de WhatsApp
   */
  static async handleSendWhatsApp(payload, res) {
    const { contact, assigned_user, message, location_id } = payload;

    // Validar datos requeridos
    if (!contact?.phone) {
      return res.status(400).json({ error: 'Falta contact.phone' });
    }

    if (!message?.text) {
      return res.status(400).json({ error: 'Falta message.text' });
    }

    // Obtener sesion basada en el agente asignado
    const routing = await RoutingService.getSessionForContact({
      ghlUserId: assigned_user?.id,
      ghlUserEmail: assigned_user?.email,
    });

    if (!routing.session) {
      logger.error('No hay sesion disponible para enviar mensaje');

      // Guardar log del error
      await MessageLog.create({
        direction: 'outbound',
        sessionName: 'none',
        fromNumber: null,
        toNumber: contact.phone,
        message: message.text,
        ghlContactId: contact.id,
        ghlUserId: assigned_user?.id,
        status: 'failed',
        metadata: { error: routing.error, routingMethod: routing.routingMethod },
      });

      return res.status(503).json({
        error: 'No hay sesiones de WhatsApp activas',
        routingMethod: routing.routingMethod,
      });
    }

    try {
      // Enviar mensaje via WAHA
      const result = await WahaService.sendTextMessage(
        routing.session.session_name,
        contact.phone,
        message.text
      );

      // Guardar log exitoso
      const log = await MessageLog.create({
        direction: 'outbound',
        sessionName: routing.session.session_name,
        fromNumber: routing.session.phone_number,
        toNumber: contact.phone,
        message: message.text,
        messageId: result.id,
        ghlContactId: contact.id,
        ghlUserId: assigned_user?.id,
        status: 'sent',
        metadata: {
          routingMethod: routing.routingMethod,
          agentName: routing.agent?.name,
        },
      });

      logger.info(`Mensaje enviado exitosamente`, {
        session: routing.session.session_name,
        to: contact.phone,
        messageId: result.id,
      });

      return res.json({
        success: true,
        messageId: result.id,
        session: routing.session.session_name,
        routingMethod: routing.routingMethod,
        logId: log.id,
      });
    } catch (error) {
      // Guardar log del error
      await MessageLog.create({
        direction: 'outbound',
        sessionName: routing.session.session_name,
        fromNumber: routing.session.phone_number,
        toNumber: contact.phone,
        message: message.text,
        ghlContactId: contact.id,
        ghlUserId: assigned_user?.id,
        status: 'failed',
        metadata: { error: error.message },
      });

      throw error;
    }
  }

  /**
   * Envia imagen por WhatsApp
   */
  static async handleSendWhatsAppImage(payload, res) {
    const { contact, assigned_user, message, image_url } = payload;

    if (!contact?.phone || !image_url) {
      return res.status(400).json({ error: 'Faltan datos requeridos' });
    }

    const routing = await RoutingService.getSessionForContact({
      ghlUserId: assigned_user?.id,
    });

    if (!routing.session) {
      return res.status(503).json({ error: 'No hay sesiones activas' });
    }

    const result = await WahaService.sendImageMessage(
      routing.session.session_name,
      contact.phone,
      image_url,
      message?.text || ''
    );

    await MessageLog.create({
      direction: 'outbound',
      sessionName: routing.session.session_name,
      fromNumber: routing.session.phone_number,
      toNumber: contact.phone,
      message: `[IMAGE] ${message?.text || ''}`,
      messageId: result.id,
      ghlContactId: contact.id,
      ghlUserId: assigned_user?.id,
      status: 'sent',
    });

    return res.json({ success: true, messageId: result.id });
  }

  /**
   * Envia archivo por WhatsApp
   */
  static async handleSendWhatsAppFile(payload, res) {
    const { contact, assigned_user, file_url, filename, message } = payload;

    if (!contact?.phone || !file_url) {
      return res.status(400).json({ error: 'Faltan datos requeridos' });
    }

    const routing = await RoutingService.getSessionForContact({
      ghlUserId: assigned_user?.id,
    });

    if (!routing.session) {
      return res.status(503).json({ error: 'No hay sesiones activas' });
    }

    const result = await WahaService.sendFileMessage(
      routing.session.session_name,
      contact.phone,
      file_url,
      filename || 'document',
      message?.text || ''
    );

    await MessageLog.create({
      direction: 'outbound',
      sessionName: routing.session.session_name,
      fromNumber: routing.session.phone_number,
      toNumber: contact.phone,
      message: `[FILE: ${filename}] ${message?.text || ''}`,
      messageId: result.id,
      ghlContactId: contact.id,
      ghlUserId: assigned_user?.id,
      status: 'sent',
    });

    return res.json({ success: true, messageId: result.id });
  }

  /**
   * Maneja webhooks de WAHA (mensajes entrantes)
   * Endpoint: POST /webhook/waha
   */
  static async handleWahaWebhook(req, res) {
    try {
      const event = req.body;
      logger.info('Webhook WAHA recibido:', { event: event.event });

      switch (event.event) {
        case 'message':
          return await WebhookController.handleIncomingMessage(event, res);

        case 'message.ack':
          return await WebhookController.handleMessageAck(event, res);

        case 'session.status':
          return await WebhookController.handleSessionStatus(event, res);

        default:
          logger.debug('Evento WAHA ignorado:', event.event);
          return res.json({ received: true });
      }
    } catch (error) {
      logger.error('Error procesando webhook WAHA:', error);
      return res.status(500).json({ error: 'Error interno' });
    }
  }

  /**
   * Procesa mensaje entrante de WhatsApp
   */
  static async handleIncomingMessage(event, res) {
    const { session, payload } = event;

    // Ignorar mensajes propios
    if (payload.fromMe) {
      return res.json({ received: true, ignored: 'own_message' });
    }

    const fromNumber = payload.from?.replace('@c.us', '');
    const messageText = payload.body || payload.text || '[Media]';

    logger.info(`Mensaje entrante en ${session}:`, {
      from: fromNumber,
      preview: messageText.substring(0, 50),
    });

    // Guardar log
    const log = await MessageLog.create({
      direction: 'inbound',
      sessionName: session,
      fromNumber,
      toNumber: payload.to?.replace('@c.us', ''),
      message: messageText,
      messageId: payload.id,
      status: 'received',
      metadata: {
        hasMedia: payload.hasMedia,
        type: payload.type,
        timestamp: payload.timestamp,
      },
    });

    // Buscar agente asociado a esta sesion
    const agent = await RoutingService.getAgentForSession(session);

    // Buscar o crear contacto en GHL
    try {
      let contact = await GhlService.findContactByPhone(fromNumber);

      if (!contact) {
        // Crear contacto nuevo
        contact = await GhlService.createContact({
          phone: fromNumber,
          name: payload.notifyName || `WhatsApp ${fromNumber}`,
        });
      }

      // Asignar al agente si existe
      if (agent && contact) {
        await GhlService.assignUserToContact(contact.id, agent.ghl_user_id);
      }

      // Agregar nota con el mensaje
      if (contact) {
        await GhlService.addNoteToContact(
          contact.id,
          `[WhatsApp - ${session}] ${messageText}`
        );

        // Actualizar log con contact ID
        await MessageLog.updateStatus(log.id, 'processed');
      }
    } catch (ghlError) {
      logger.error('Error sincronizando con GHL:', ghlError.message);
      // No fallar el webhook por errores de GHL
    }

    return res.json({
      received: true,
      session,
      from: fromNumber,
      logId: log.id,
    });
  }

  /**
   * Maneja confirmacion de entrega de mensaje
   */
  static async handleMessageAck(event, res) {
    const { payload } = event;

    // Actualizar status del mensaje si lo tenemos
    if (payload.id) {
      const log = await MessageLog.findByMessageId(payload.id);
      if (log) {
        const ackStatus = payload.ack >= 2 ? 'delivered' : 'sent';
        await MessageLog.updateStatus(log.id, ackStatus);
      }
    }

    return res.json({ received: true });
  }

  /**
   * Maneja cambios de estado de sesion
   */
  static async handleSessionStatus(event, res) {
    const { session, payload } = event;
    const status = payload.status;

    logger.info(`Estado de sesion ${session}: ${status}`);

    // Actualizar estado en BD
    await WhatsAppSession.updateStatus(session, status);

    // Si la sesion se conecto, obtener numero de telefono
    if (status === 'WORKING') {
      try {
        const me = await WahaService.getMe(session);
        if (me?.id) {
          const phoneNumber = me.id.replace('@c.us', '');
          await WhatsAppSession.updatePhoneNumber(session, phoneNumber);
          logger.info(`Sesion ${session} conectada con numero: ${phoneNumber}`);
        }
      } catch (error) {
        logger.warn(`No se pudo obtener numero de ${session}:`, error.message);
      }
    }

    return res.json({ received: true, session, status });
  }
}

module.exports = WebhookController;
