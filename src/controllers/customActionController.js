const WahaService = require('../services/wahaService');
const RoutingService = require('../services/routingService');
const MessageLog = require('../models/MessageLog');
const logger = require('../config/logger');

/**
 * Custom Actions Controller
 * Maneja las acciones personalizadas que se ejecutan desde workflows de GHL
 */
class CustomActionController {
  /**
   * Endpoint principal para Custom Actions de GHL
   * POST /actions/execute
   *
   * GHL envía el payload con la configuración de la acción
   */
  static async execute(req, res) {
    try {
      const { actionType, payload, locationId, contactId, workflowId } = req.body;

      logger.info(`Custom Action ejecutada: ${actionType}`, { locationId, contactId });

      switch (actionType) {
        case 'send_whatsapp_message':
          return await CustomActionController.sendWhatsAppMessage(req, res);

        case 'send_whatsapp_template':
          return await CustomActionController.sendWhatsAppTemplate(req, res);

        case 'send_whatsapp_media':
          return await CustomActionController.sendWhatsAppMedia(req, res);

        default:
          return res.status(400).json({
            success: false,
            error: `Acción no soportada: ${actionType}`,
          });
      }
    } catch (error) {
      logger.error('Error en Custom Action:', error);
      return res.status(500).json({
        success: false,
        error: 'Error interno ejecutando acción',
      });
    }
  }

  /**
   * Acción: Enviar mensaje de WhatsApp
   */
  static async sendWhatsAppMessage(req, res) {
    const {
      locationId,
      contactId,
      contact,
      assignedUserId,
      message,
      sessionName, // Opcional: forzar una sesión específica
    } = req.body;

    // Validar datos requeridos
    if (!contact?.phone) {
      return res.status(400).json({
        success: false,
        error: 'El contacto debe tener número de teléfono',
      });
    }

    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'El mensaje es requerido',
      });
    }

    try {
      // Determinar qué sesión usar
      let session;

      if (sessionName) {
        // Si se especifica sesión, usarla directamente
        session = await RoutingService.getSessionByName(locationId, sessionName);
      } else {
        // Usar routing por agente
        const routing = await RoutingService.getSessionForContact({
          locationId,
          ghlUserId: assignedUserId,
        });
        session = routing.session;
      }

      if (!session || session.status !== 'WORKING') {
        // Guardar log de fallo
        await MessageLog.create({
          locationId,
          direction: 'outbound',
          sessionName: session?.session_name || 'none',
          toNumber: contact.phone,
          message,
          ghlContactId: contactId,
          ghlUserId: assignedUserId,
          status: 'failed',
          metadata: { error: 'No hay sesión activa disponible' },
        });

        return res.status(503).json({
          success: false,
          error: 'No hay sesión de WhatsApp activa',
          retryable: true,
        });
      }

      // Enviar mensaje
      const result = await WahaService.sendTextMessage(
        session.session_name,
        contact.phone,
        message
      );

      // Guardar log exitoso
      await MessageLog.create({
        locationId,
        direction: 'outbound',
        sessionName: session.session_name,
        fromNumber: session.phone_number,
        toNumber: contact.phone,
        message,
        messageId: typeof result.id === 'object' ? JSON.stringify(result.id) : result.id,
        ghlContactId: contactId,
        ghlUserId: assignedUserId,
        status: 'sent',
      });

      return res.json({
        success: true,
        messageId: result.id,
        session: session.session_name,
        phoneUsed: session.phone_number,
      });
    } catch (error) {
      logger.error('Error enviando WhatsApp:', error);

      // Guardar log de error
      await MessageLog.create({
        locationId,
        direction: 'outbound',
        sessionName: 'error',
        toNumber: contact.phone,
        message,
        ghlContactId: contactId,
        ghlUserId: assignedUserId,
        status: 'failed',
        metadata: { error: error.message },
      });

      return res.status(500).json({
        success: false,
        error: error.message,
        retryable: true,
      });
    }
  }

  /**
   * Acción: Enviar template de WhatsApp (para WhatsApp Business API)
   * Nota: WAHA no soporta templates oficiales, esto es para compatibilidad futura
   */
  static async sendWhatsAppTemplate(req, res) {
    const {
      locationId,
      contactId,
      contact,
      assignedUserId,
      templateName,
      templateParams,
    } = req.body;

    // Por ahora, convertir template a mensaje de texto
    // En el futuro, esto podría usar la API oficial de WhatsApp Business
    const message = CustomActionController.renderTemplate(templateName, templateParams);

    // Reusar la lógica de envío de mensaje
    req.body.message = message;
    return await CustomActionController.sendWhatsAppMessage(req, res);
  }

  /**
   * Acción: Enviar media por WhatsApp
   */
  static async sendWhatsAppMedia(req, res) {
    const {
      locationId,
      contactId,
      contact,
      assignedUserId,
      mediaUrl,
      mediaType, // 'image', 'document', 'video'
      caption,
      filename,
    } = req.body;

    if (!contact?.phone || !mediaUrl) {
      return res.status(400).json({
        success: false,
        error: 'Se requiere número de teléfono y URL del media',
      });
    }

    try {
      const routing = await RoutingService.getSessionForContact({
        locationId,
        ghlUserId: assignedUserId,
      });

      if (!routing.session || routing.session.status !== 'WORKING') {
        return res.status(503).json({
          success: false,
          error: 'No hay sesión de WhatsApp activa',
          retryable: true,
        });
      }

      let result;

      switch (mediaType) {
        case 'image':
          result = await WahaService.sendImageMessage(
            routing.session.session_name,
            contact.phone,
            mediaUrl,
            caption || ''
          );
          break;

        case 'document':
        case 'file':
          result = await WahaService.sendFileMessage(
            routing.session.session_name,
            contact.phone,
            mediaUrl,
            filename || 'document',
            caption || ''
          );
          break;

        default:
          return res.status(400).json({
            success: false,
            error: `Tipo de media no soportado: ${mediaType}`,
          });
      }

      // Guardar log
      await MessageLog.create({
        locationId,
        direction: 'outbound',
        sessionName: routing.session.session_name,
        fromNumber: routing.session.phone_number,
        toNumber: contact.phone,
        message: `[${mediaType.toUpperCase()}] ${caption || mediaUrl}`,
        messageId: typeof result.id === 'object' ? JSON.stringify(result.id) : result.id,
        ghlContactId: contactId,
        ghlUserId: assignedUserId,
        status: 'sent',
      });

      return res.json({
        success: true,
        messageId: result.id,
        session: routing.session.session_name,
      });
    } catch (error) {
      logger.error('Error enviando media:', error);
      return res.status(500).json({
        success: false,
        error: error.message,
        retryable: true,
      });
    }
  }

  /**
   * Renderiza un template simple con parámetros
   */
  static renderTemplate(templateName, params = {}) {
    // Templates predefinidos básicos
    const templates = {
      welcome: 'Hola {{name}}, bienvenido a nuestro servicio!',
      appointment_reminder: 'Hola {{name}}, te recordamos tu cita el {{date}} a las {{time}}.',
      follow_up: 'Hola {{name}}, queríamos hacer seguimiento sobre {{topic}}.',
    };

    let message = templates[templateName] || templateName;

    // Reemplazar variables
    Object.entries(params).forEach(([key, value]) => {
      message = message.replace(new RegExp(`{{${key}}}`, 'g'), value || '');
    });

    return message;
  }

  /**
   * Endpoint para obtener la configuración de Custom Actions
   * GET /actions/config
   *
   * Retorna la estructura de las acciones disponibles para el marketplace
   */
  static getActionsConfig(req, res) {
    const config = {
      actions: [
        {
          key: 'send_whatsapp_message',
          name: 'Send WhatsApp Message',
          description: 'Send a WhatsApp message using the assigned agent\'s number',
          fields: [
            {
              key: 'message',
              label: 'Message',
              type: 'textarea',
              required: true,
              placeholder: 'Enter your message...',
              supportsVariables: true,
            },
            {
              key: 'sessionName',
              label: 'WhatsApp Session (Optional)',
              type: 'select',
              required: false,
              description: 'Leave empty to use the assigned agent\'s number',
              dynamicOptions: '/api/sessions/options',
            },
          ],
        },
        {
          key: 'send_whatsapp_media',
          name: 'Send WhatsApp Media',
          description: 'Send an image or document via WhatsApp',
          fields: [
            {
              key: 'mediaUrl',
              label: 'Media URL',
              type: 'text',
              required: true,
              supportsVariables: true,
            },
            {
              key: 'mediaType',
              label: 'Media Type',
              type: 'select',
              required: true,
              options: [
                { value: 'image', label: 'Image' },
                { value: 'document', label: 'Document' },
              ],
            },
            {
              key: 'caption',
              label: 'Caption',
              type: 'textarea',
              required: false,
              supportsVariables: true,
            },
          ],
        },
      ],
    };

    return res.json(config);
  }
}

module.exports = CustomActionController;
