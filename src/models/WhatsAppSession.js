const db = require('../config/database');

class WhatsAppSession {
  static async findAll() {
    const result = await db.query(
      'SELECT * FROM whatsapp_sessions ORDER BY created_at DESC'
    );
    return result.rows;
  }

  static async findByName(sessionName) {
    const result = await db.query(
      'SELECT * FROM whatsapp_sessions WHERE session_name = $1',
      [sessionName]
    );
    return result.rows[0];
  }

  static async findById(id) {
    const result = await db.query(
      'SELECT * FROM whatsapp_sessions WHERE id = $1',
      [id]
    );
    return result.rows[0];
  }

  static async create({ sessionName, phoneNumber, status = 'disconnected', engine = 'NOWEB' }) {
    const result = await db.query(
      `INSERT INTO whatsapp_sessions (session_name, phone_number, status, engine)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [sessionName, phoneNumber, status, engine]
    );
    return result.rows[0];
  }

  static async updateStatus(sessionName, status) {
    const result = await db.query(
      `UPDATE whatsapp_sessions
       SET status = $1, updated_at = NOW()
       WHERE session_name = $2
       RETURNING *`,
      [status, sessionName]
    );
    return result.rows[0];
  }

  static async updatePhoneNumber(sessionName, phoneNumber) {
    const result = await db.query(
      `UPDATE whatsapp_sessions
       SET phone_number = $1, updated_at = NOW()
       WHERE session_name = $2
       RETURNING *`,
      [phoneNumber, sessionName]
    );
    return result.rows[0];
  }

  static async delete(sessionName) {
    const result = await db.query(
      'DELETE FROM whatsapp_sessions WHERE session_name = $1 RETURNING *',
      [sessionName]
    );
    return result.rows[0];
  }

  static async getActiveCount() {
    const result = await db.query(
      "SELECT COUNT(*) FROM whatsapp_sessions WHERE status = 'WORKING'"
    );
    return parseInt(result.rows[0].count, 10);
  }
}

module.exports = WhatsAppSession;
