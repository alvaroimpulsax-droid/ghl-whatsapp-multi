const axios = require('axios');
const logger = require('../config/logger');

const GHL_API_URL = 'https://services.leadconnectorhq.com';
const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;

const ghlClient = axios.create({
  baseURL: GHL_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${GHL_API_KEY}`,
    'Version': '2021-07-28',
  },
});

class GhlService {
  /**
   * Busca un contacto por numero de telefono
   */
  static async findContactByPhone(phone, locationId = GHL_LOCATION_ID) {
    try {
      const response = await ghlClient.get('/contacts/', {
        params: {
          locationId,
          query: phone,
        },
      });

      const contacts = response.data.contacts || [];
      return contacts.find(c =>
        c.phone === phone ||
        c.phone?.replace(/\D/g, '') === phone.replace(/\D/g, '')
      );
    } catch (error) {
      logger.error('Error buscando contacto en GHL:', error.message);
      throw error;
    }
  }

  /**
   * Crea un nuevo contacto en GHL
   */
  static async createContact({ phone, name, email, locationId = GHL_LOCATION_ID }) {
    try {
      const response = await ghlClient.post('/contacts/', {
        locationId,
        phone,
        name: name || 'WhatsApp Contact',
        email,
        source: 'WhatsApp Multi-Number Plugin',
      });

      logger.info(`Contacto creado en GHL: ${response.data.contact.id}`);
      return response.data.contact;
    } catch (error) {
      logger.error('Error creando contacto en GHL:', error.message);
      throw error;
    }
  }

  /**
   * Actualiza un contacto existente
   */
  static async updateContact(contactId, data) {
    try {
      const response = await ghlClient.put(`/contacts/${contactId}`, data);
      return response.data.contact;
    } catch (error) {
      logger.error('Error actualizando contacto en GHL:', error.message);
      throw error;
    }
  }

  /**
   * Asigna un usuario a un contacto
   */
  static async assignUserToContact(contactId, userId) {
    try {
      const response = await ghlClient.put(`/contacts/${contactId}`, {
        assignedTo: userId,
      });
      logger.info(`Usuario ${userId} asignado a contacto ${contactId}`);
      return response.data.contact;
    } catch (error) {
      logger.error('Error asignando usuario a contacto:', error.message);
      throw error;
    }
  }

  /**
   * Agrega una nota a un contacto
   */
  static async addNoteToContact(contactId, body) {
    try {
      const response = await ghlClient.post(`/contacts/${contactId}/notes`, {
        body,
      });
      return response.data.note;
    } catch (error) {
      logger.error('Error agregando nota a contacto:', error.message);
      throw error;
    }
  }

  /**
   * Obtiene los usuarios de una ubicacion
   */
  static async getUsers(locationId = GHL_LOCATION_ID) {
    try {
      const response = await ghlClient.get('/users/', {
        params: { locationId },
      });
      return response.data.users || [];
    } catch (error) {
      logger.error('Error obteniendo usuarios de GHL:', error.message);
      throw error;
    }
  }

  /**
   * Obtiene un usuario especifico
   */
  static async getUser(userId) {
    try {
      const response = await ghlClient.get(`/users/${userId}`);
      return response.data.user;
    } catch (error) {
      logger.error('Error obteniendo usuario de GHL:', error.message);
      throw error;
    }
  }

  /**
   * Crea una tarea para un contacto
   */
  static async createTask(contactId, { title, body, dueDate, assignedTo }) {
    try {
      const response = await ghlClient.post(`/contacts/${contactId}/tasks`, {
        title,
        body,
        dueDate,
        assignedTo,
      });
      return response.data.task;
    } catch (error) {
      logger.error('Error creando tarea en GHL:', error.message);
      throw error;
    }
  }

  /**
   * Dispara un workflow/automatizacion
   */
  static async triggerWorkflow(workflowId, contactId, locationId = GHL_LOCATION_ID) {
    try {
      const response = await ghlClient.post('/workflows/trigger', {
        locationId,
        workflowId,
        contactId,
      });
      return response.data;
    } catch (error) {
      logger.error('Error disparando workflow:', error.message);
      throw error;
    }
  }

  /**
   * Envia una conversacion (mensaje) al contacto via la API de GHL
   * Nota: Esto es diferente de enviar via WAHA, esto usa el canal de GHL
   */
  static async sendConversationMessage(contactId, message, type = 'SMS') {
    try {
      const response = await ghlClient.post('/conversations/messages', {
        contactId,
        message,
        type,
      });
      return response.data;
    } catch (error) {
      logger.error('Error enviando mensaje via GHL:', error.message);
      throw error;
    }
  }

  /**
   * Verifica si la API key es valida
   */
  static async validateApiKey() {
    try {
      await ghlClient.get('/locations/', {
        params: { limit: 1 },
      });
      return true;
    } catch (error) {
      logger.error('API Key de GHL invalida o sin permisos');
      return false;
    }
  }
}

module.exports = GhlService;
