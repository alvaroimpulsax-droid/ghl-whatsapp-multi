const db = require('../config/database');

class MessageLog {
  static async create({
    direction,
    sessionName,
    fromNumber,
    toNumber,
    message,
    messageId = null,
    ghlContactId = null,
    ghlUserId = null,
    status = 'pending',
    metadata = null,
  }) {
    const result = await db.query(
      `INSERT INTO message_logs
       (direction, session_name, from_number, to_number, message, message_id, ghl_contact_id, ghl_user_id, status, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [direction, sessionName, fromNumber, toNumber, message, messageId, ghlContactId, ghlUserId, status, metadata ? JSON.stringify(metadata) : null]
    );
    return result.rows[0];
  }

  static async updateStatus(id, status, errorMessage = null) {
    const result = await db.query(
      `UPDATE message_logs
       SET status = $1, error_message = $2
       WHERE id = $3
       RETURNING *`,
      [status, errorMessage, id]
    );
    return result.rows[0];
  }

  static async findByMessageId(messageId) {
    const result = await db.query(
      'SELECT * FROM message_logs WHERE message_id = $1',
      [messageId]
    );
    return result.rows[0];
  }

  static async findByContactId(ghlContactId, limit = 50) {
    const result = await db.query(
      `SELECT * FROM message_logs
       WHERE ghl_contact_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [ghlContactId, limit]
    );
    return result.rows;
  }

  static async findBySession(sessionName, limit = 100) {
    const result = await db.query(
      `SELECT * FROM message_logs
       WHERE session_name = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [sessionName, limit]
    );
    return result.rows;
  }

  static async getStats(days = 7) {
    const result = await db.query(`
      SELECT
        direction,
        status,
        COUNT(*) as count,
        DATE(created_at) as date
      FROM message_logs
      WHERE created_at >= NOW() - INTERVAL '${days} days'
      GROUP BY direction, status, DATE(created_at)
      ORDER BY date DESC
    `);
    return result.rows;
  }

  static async getRecentBySession(sessionName, limit = 20) {
    const result = await db.query(
      `SELECT * FROM message_logs
       WHERE session_name = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [sessionName, limit]
    );
    return result.rows;
  }
}

module.exports = MessageLog;
