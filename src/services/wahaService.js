const axios = require('axios');
const logger = require('../config/logger');

const WAHA_URL = process.env.WAHA_URL || 'http://localhost:3000';
const WAHA_API_KEY = process.env.WAHA_API_KEY;

const wahaClient = axios.create({
  baseURL: WAHA_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    ...(WAHA_API_KEY && { 'X-Api-Key': WAHA_API_KEY }),
  },
});

class WahaService {
  /**
   * Obtiene todas las sesiones de WAHA
   */
  static async getSessions() {
    try {
      const response = await wahaClient.get('/api/sessions');
      return response.data;
    } catch (error) {
      logger.error('Error obteniendo sesiones de WAHA:', error.message);
      throw error;
    }
  }

  /**
   * Obtiene una sesion especifica
   */
  static async getSession(sessionName) {
    try {
      const response = await wahaClient.get(`/api/sessions/${sessionName}`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error(`Error obteniendo sesion ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Crea una nueva sesion de WhatsApp
   * Retorna el QR code para escanear
   */
  static async createSession(sessionName, config = {}) {
    try {
      const payload = {
        name: sessionName,
        config: {
          proxy: null,
          webhooks: [
            {
              url: `${process.env.WEBHOOK_BASE_URL || 'http://backend:4000'}/webhook/waha`,
              events: ['message', 'message.ack', 'session.status'],
            },
          ],
          ...config,
        },
      };

      const response = await wahaClient.post('/api/sessions', payload);
      logger.info(`Sesion ${sessionName} creada exitosamente`);
      return response.data;
    } catch (error) {
      logger.error(`Error creando sesion ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Inicia una sesion existente
   */
  static async startSession(sessionName) {
    try {
      const response = await wahaClient.post(`/api/sessions/${sessionName}/start`);
      logger.info(`Sesion ${sessionName} iniciada`);
      return response.data;
    } catch (error) {
      logger.error(`Error iniciando sesion ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Detiene una sesion
   */
  static async stopSession(sessionName) {
    try {
      const response = await wahaClient.post(`/api/sessions/${sessionName}/stop`);
      logger.info(`Sesion ${sessionName} detenida`);
      return response.data;
    } catch (error) {
      logger.error(`Error deteniendo sesion ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Elimina una sesion
   */
  static async deleteSession(sessionName) {
    try {
      const response = await wahaClient.delete(`/api/sessions/${sessionName}`);
      logger.info(`Sesion ${sessionName} eliminada`);
      return response.data;
    } catch (error) {
      logger.error(`Error eliminando sesion ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Obtiene el QR code para autenticar una sesion
   */
  static async getQRCode(sessionName) {
    try {
      const response = await wahaClient.get(`/api/${sessionName}/auth/qr`, {
        params: { format: 'raw' },
      });
      return response.data;
    } catch (error) {
      logger.error(`Error obteniendo QR para ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Obtiene informacion del numero conectado
   */
  static async getMe(sessionName) {
    try {
      const response = await wahaClient.get(`/api/sessions/${sessionName}/me`);
      return response.data;
    } catch (error) {
      logger.error(`Error obteniendo info de ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Envia un mensaje de texto
   */
  static async sendTextMessage(sessionName, chatId, text) {
    try {
      // Formatear el chatId si es necesario (agregar @c.us)
      const formattedChatId = this.formatChatId(chatId);

      const response = await wahaClient.post(`/api/sendText`, {
        session: sessionName,
        chatId: formattedChatId,
        text,
      });

      logger.info(`Mensaje enviado via ${sessionName} a ${formattedChatId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error enviando mensaje via ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Envia un mensaje con imagen
   */
  static async sendImageMessage(sessionName, chatId, imageUrl, caption = '') {
    try {
      const formattedChatId = this.formatChatId(chatId);

      const response = await wahaClient.post(`/api/sendImage`, {
        session: sessionName,
        chatId: formattedChatId,
        file: { url: imageUrl },
        caption,
      });

      return response.data;
    } catch (error) {
      logger.error(`Error enviando imagen via ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Envia un documento/archivo
   */
  static async sendFileMessage(sessionName, chatId, fileUrl, filename, caption = '') {
    try {
      const formattedChatId = this.formatChatId(chatId);

      const response = await wahaClient.post(`/api/sendFile`, {
        session: sessionName,
        chatId: formattedChatId,
        file: { url: fileUrl },
        filename,
        caption,
      });

      return response.data;
    } catch (error) {
      logger.error(`Error enviando archivo via ${sessionName}:`, error.message);
      throw error;
    }
  }

  /**
   * Verifica si un numero tiene WhatsApp
   */
  static async checkNumber(sessionName, phoneNumber) {
    try {
      const formattedChatId = this.formatChatId(phoneNumber);

      const response = await wahaClient.get(`/api/contacts/check-exists`, {
        params: {
          session: sessionName,
          phone: formattedChatId.replace('@c.us', ''),
        },
      });

      return response.data;
    } catch (error) {
      logger.error(`Error verificando numero ${phoneNumber}:`, error.message);
      throw error;
    }
  }

  /**
   * Formatea el chatId para WhatsApp
   * Convierte +521234567890 a 521234567890@c.us
   */
  static formatChatId(phoneNumber) {
    if (!phoneNumber) return null;

    // Si ya tiene el formato correcto
    if (phoneNumber.endsWith('@c.us')) {
      return phoneNumber;
    }

    // Remover caracteres no numericos excepto el +
    let cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // Remover el + inicial si existe
    if (cleaned.startsWith('+')) {
      cleaned = cleaned.substring(1);
    }

    return `${cleaned}@c.us`;
  }

  /**
   * Verifica si WAHA esta disponible
   */
  static async healthCheck() {
    try {
      const response = await wahaClient.get('/api/sessions');
      return { status: 'ok', sessions: response.data.length };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }
}

module.exports = WahaService;
