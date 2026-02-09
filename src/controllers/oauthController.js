const axios = require('axios');
const logger = require('../config/logger');
const db = require('../config/database');

const GHL_AUTH_URL = 'https://marketplace.gohighlevel.com/oauth/authorize';
const GHL_TOKEN_URL = 'https://services.leadconnectorhq.com/oauth/token';
const GHL_API_URL = 'https://services.leadconnectorhq.com';

class OAuthController {
  /**
   * Inicia el flujo OAuth - redirige a GHL para autorización
   * GET /oauth/authorize
   */
  static authorize(req, res) {
    const clientId = process.env.GHL_CLIENT_ID;
    const redirectUri = process.env.GHL_REDIRECT_URI;
    const scopes = [
      'contacts.readonly',
      'contacts.write',
      'users.readonly',
      'locations.readonly',
      'workflows.readonly',
    ].join(' ');

    const authUrl = `${GHL_AUTH_URL}?` +
      `response_type=code&` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `scope=${encodeURIComponent(scopes)}`;

    logger.info('Redirigiendo a OAuth de GHL');
    res.redirect(authUrl);
  }

  /**
   * Callback de OAuth - recibe el código y obtiene tokens
   * GET /oauth/callback
   */
  static async callback(req, res) {
    try {
      const { code } = req.query;

      if (!code) {
        return res.status(400).send('Código de autorización no recibido');
      }

      // Intercambiar código por tokens
      const tokenResponse = await axios.post(GHL_TOKEN_URL, {
        client_id: process.env.GHL_CLIENT_ID,
        client_secret: process.env.GHL_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.GHL_REDIRECT_URI,
      }, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      const {
        access_token,
        refresh_token,
        expires_in,
        locationId,
        companyId,
        userId,
      } = tokenResponse.data;

      // Guardar tokens en la base de datos
      await OAuthController.saveTokens({
        locationId,
        companyId,
        userId,
        accessToken: access_token,
        refreshToken: refresh_token,
        expiresAt: new Date(Date.now() + expires_in * 1000),
      });

      logger.info(`OAuth completado para location: ${locationId}`);

      // Redirigir al frontend dentro de GHL
      res.redirect(`${process.env.APP_URL}/app?locationId=${locationId}`);
    } catch (error) {
      logger.error('Error en OAuth callback:', error.response?.data || error.message);
      res.status(500).send('Error en autenticación');
    }
  }

  /**
   * Guarda o actualiza tokens en la BD
   */
  static async saveTokens({ locationId, companyId, userId, accessToken, refreshToken, expiresAt }) {
    await db.query(`
      INSERT INTO ghl_installations (location_id, company_id, user_id, access_token, refresh_token, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (location_id)
      DO UPDATE SET
        access_token = EXCLUDED.access_token,
        refresh_token = EXCLUDED.refresh_token,
        expires_at = EXCLUDED.expires_at,
        updated_at = NOW()
    `, [locationId, companyId, userId, accessToken, refreshToken, expiresAt]);
  }

  /**
   * Obtiene tokens válidos para una location
   */
  static async getTokens(locationId) {
    const result = await db.query(
      'SELECT * FROM ghl_installations WHERE location_id = $1',
      [locationId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const installation = result.rows[0];

    // Verificar si el token expiró
    if (new Date(installation.expires_at) <= new Date()) {
      // Refrescar token
      return await OAuthController.refreshTokens(installation);
    }

    return installation;
  }

  /**
   * Refresca tokens expirados
   */
  static async refreshTokens(installation) {
    try {
      const response = await axios.post(GHL_TOKEN_URL, {
        client_id: process.env.GHL_CLIENT_ID,
        client_secret: process.env.GHL_CLIENT_SECRET,
        grant_type: 'refresh_token',
        refresh_token: installation.refresh_token,
      }, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      const { access_token, refresh_token, expires_in } = response.data;

      await OAuthController.saveTokens({
        locationId: installation.location_id,
        companyId: installation.company_id,
        userId: installation.user_id,
        accessToken: access_token,
        refreshToken: refresh_token,
        expiresAt: new Date(Date.now() + expires_in * 1000),
      });

      return {
        ...installation,
        access_token,
        refresh_token,
        expires_at: new Date(Date.now() + expires_in * 1000),
      };
    } catch (error) {
      logger.error('Error refrescando tokens:', error.message);
      throw error;
    }
  }

  /**
   * SSO Handler - valida el token de sesión de GHL
   * POST /oauth/sso
   */
  static async ssoHandler(req, res) {
    try {
      const { ssoToken } = req.body;

      if (!ssoToken) {
        return res.status(400).json({ error: 'Token SSO requerido' });
      }

      // Decodificar y validar el token SSO
      // El token viene codificado en base64 y contiene info del usuario
      const decoded = JSON.parse(Buffer.from(ssoToken, 'base64').toString());

      const { locationId, companyId, userId, email, role } = decoded;

      // Verificar que tenemos instalación para esta location
      const installation = await OAuthController.getTokens(locationId);

      if (!installation) {
        return res.status(401).json({
          error: 'App no instalada',
          installUrl: `${process.env.APP_URL}/oauth/authorize`,
        });
      }

      // Crear sesión para el frontend
      const sessionToken = Buffer.from(JSON.stringify({
        locationId,
        companyId,
        userId,
        email,
        role,
        exp: Date.now() + 24 * 60 * 60 * 1000, // 24 horas
      })).toString('base64');

      return res.json({
        success: true,
        sessionToken,
        user: { email, role },
        locationId,
      });
    } catch (error) {
      logger.error('Error en SSO:', error.message);
      return res.status(401).json({ error: 'Token SSO inválido' });
    }
  }

  /**
   * Middleware para validar sesión en requests del frontend
   */
  static async validateSession(req, res, next) {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No autorizado' });
      }

      const token = authHeader.split(' ')[1];
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString());

      if (decoded.exp < Date.now()) {
        return res.status(401).json({ error: 'Sesión expirada' });
      }

      req.ghlUser = decoded;
      next();
    } catch (error) {
      return res.status(401).json({ error: 'Token inválido' });
    }
  }

  /**
   * Desinstalar app - cleanup
   * POST /oauth/uninstall
   */
  static async uninstall(req, res) {
    try {
      const { locationId } = req.body;

      if (!locationId) {
        return res.status(400).json({ error: 'locationId requerido' });
      }

      // Eliminar datos de la instalación
      await db.query('DELETE FROM ghl_installations WHERE location_id = $1', [locationId]);
      await db.query('DELETE FROM agents WHERE location_id = $1', [locationId]);

      logger.info(`App desinstalada de location: ${locationId}`);

      return res.json({ success: true });
    } catch (error) {
      logger.error('Error en uninstall:', error.message);
      return res.status(500).json({ error: 'Error interno' });
    }
  }
}

module.exports = OAuthController;
