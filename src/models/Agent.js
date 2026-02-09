const db = require('../config/database');

class Agent {
  static async findAll() {
    const result = await db.query(`
      SELECT a.*, ws.session_name, ws.phone_number, ws.status as session_status
      FROM agents a
      LEFT JOIN whatsapp_sessions ws ON a.whatsapp_session_id = ws.id
      ORDER BY a.created_at DESC
    `);
    return result.rows;
  }

  static async findByGhlUserId(ghlUserId) {
    const result = await db.query(`
      SELECT a.*, ws.session_name, ws.phone_number, ws.status as session_status
      FROM agents a
      LEFT JOIN whatsapp_sessions ws ON a.whatsapp_session_id = ws.id
      WHERE a.ghl_user_id = $1
    `, [ghlUserId]);
    return result.rows[0];
  }

  static async findById(id) {
    const result = await db.query(`
      SELECT a.*, ws.session_name, ws.phone_number, ws.status as session_status
      FROM agents a
      LEFT JOIN whatsapp_sessions ws ON a.whatsapp_session_id = ws.id
      WHERE a.id = $1
    `, [id]);
    return result.rows[0];
  }

  static async findDefault() {
    const result = await db.query(`
      SELECT a.*, ws.session_name, ws.phone_number, ws.status as session_status
      FROM agents a
      LEFT JOIN whatsapp_sessions ws ON a.whatsapp_session_id = ws.id
      WHERE a.is_default = TRUE
      LIMIT 1
    `);
    return result.rows[0];
  }

  static async create({ ghlUserId, name, email, whatsappSessionId = null, isDefault = false }) {
    const result = await db.query(
      `INSERT INTO agents (ghl_user_id, name, email, whatsapp_session_id, is_default)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [ghlUserId, name, email, whatsappSessionId, isDefault]
    );
    return result.rows[0];
  }

  static async update(id, { name, email, whatsappSessionId, isDefault }) {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      fields.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (email !== undefined) {
      fields.push(`email = $${paramCount++}`);
      values.push(email);
    }
    if (whatsappSessionId !== undefined) {
      fields.push(`whatsapp_session_id = $${paramCount++}`);
      values.push(whatsappSessionId);
    }
    if (isDefault !== undefined) {
      fields.push(`is_default = $${paramCount++}`);
      values.push(isDefault);
    }

    if (fields.length === 0) return null;

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await db.query(
      `UPDATE agents SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );
    return result.rows[0];
  }

  static async assignSession(agentId, sessionId) {
    const result = await db.query(
      `UPDATE agents
       SET whatsapp_session_id = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [sessionId, agentId]
    );
    return result.rows[0];
  }

  static async findBySessionId(sessionId) {
    const result = await db.query(
      'SELECT * FROM agents WHERE whatsapp_session_id = $1',
      [sessionId]
    );
    return result.rows;
  }

  static async delete(id) {
    const result = await db.query(
      'DELETE FROM agents WHERE id = $1 RETURNING *',
      [id]
    );
    return result.rows[0];
  }
}

module.exports = Agent;
